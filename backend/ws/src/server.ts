import { WebSocketServer, WebSocket } from "ws";
import http from "http";
import Redis from "ioredis";
import dotenv from "dotenv";
import { verifyAccessToken, verifyWsTicket } from "../../shared/auth/token";
import prisma from "../../shared/db/client";
import { getBoardRole } from "../../shared/db/access";

dotenv.config();

interface AuthenticatedSocket extends WebSocket {
    userId: number;
    boardId?: number;
    isAlive: boolean;
    joinSeq: number;
}

const subscriber = new Redis(process.env.REDIS_URL ?? "redis://localhost:6379");
subscriber.on("error", (err) => console.error("[redis] subscriber error:", err.message));
const rooms = new Map<number, Set<AuthenticatedSocket>>();

const server = http.createServer((req, res) => {
    const ok = req.method === "GET" && (req.url === "/" || req.url === "/health");
    res.writeHead(ok ? 200 : 404, { "Content-Type": "application/json" });
    res.end(JSON.stringify(ok ? { status: "ok" } : { message: "Not found" }));
});
const wss = new WebSocketServer({ noServer: true, maxPayload: 4 * 1024 });

function reject(socket: import("stream").Duplex, status: string) {
    socket.write(`HTTP/1.1 ${status}\r\n\r\n`);
    socket.destroy();
}

function authenticateUpgrade(req: http.IncomingMessage): number | null {
    try {
        const ticket = new URL(req.url ?? "/", "http://localhost").searchParams.get("ticket");
        if (ticket) return verifyWsTicket(ticket).userId;
        const token = parseCookies(req.headers.cookie || "")["accessToken"];
        if (token) return verifyAccessToken(token).userId;
    } catch {
    }
    return null;
}

server.on("upgrade", (req, socket, head) => {
    const allowedOrigin = process.env.FRONTEND_URL;
    if (allowedOrigin && req.headers.origin && req.headers.origin !== allowedOrigin) {
        return reject(socket, "403 Forbidden");
    }

    const userId = authenticateUpgrade(req);
    if (!userId) return reject(socket, "401 Unauthorized");

    wss.handleUpgrade(req, socket, head, (ws) => {
        const authSocket = ws as AuthenticatedSocket;
        authSocket.userId = userId;
        authSocket.isAlive = true;
        authSocket.joinSeq = 0;
        wss.emit("connection", authSocket);
    });
});

wss.on("connection", (ws: AuthenticatedSocket) => {
    console.log(`User ${ws.userId} connected`);
    ws.on("pong", () => { ws.isAlive = true; });

    ws.on("message", async (data) => {
        let message: { type?: unknown; boardId?: unknown };
        try {
            message = JSON.parse(data.toString());
        } catch {
            return;
        }
        if (message.type === "join" && typeof message.boardId === "number") {
            await handleJoin(ws, message.boardId);
        }
        if (message.type === "leave") {
            ws.joinSeq++;
            leaveRoom(ws);
        }
    });

    ws.on("close", () => {
        leaveRoom(ws);
        console.log(`User ${ws.userId} disconnected`);
    });
});

async function handleJoin(ws: AuthenticatedSocket, boardId: number) {
    const seq = ++ws.joinSeq;
    let isMember: boolean;
    try {
        isMember = (await getBoardRole(boardId, ws.userId)) !== null;
    } catch (err) {
        console.error("[ws] membership check failed:", (err as Error).message);
        if (ws.readyState === WebSocket.OPEN) ws.close(1011, "Try again");
        return;
    }
    if (seq !== ws.joinSeq || ws.readyState !== WebSocket.OPEN) return;

    if (!isMember) {
        ws.send(JSON.stringify({ type: "join_denied", boardId }));
        return;
    }
    joinRoom(ws, boardId);
    console.log(`User ${ws.userId} joined board ${boardId}`);
}

function joinRoom(ws: AuthenticatedSocket, boardId: number) {
    leaveRoom(ws);
    if (!rooms.has(boardId)) rooms.set(boardId, new Set());
    const room = rooms.get(boardId)!;
    room.add(ws);
    ws.boardId = boardId;

    const joinedEvent = JSON.stringify({ type: "user_joined_board", userId: ws.userId });
    for (const socket of room) {
        if (socket !== ws && socket.readyState === WebSocket.OPEN) {
            socket.send(joinedEvent);
        }
    }

    const onlineUserIds = Array.from(new Set(Array.from(room).map((s) => s.userId)));
    if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "board_presence", onlineUserIds }));
    }
}

function leaveRoom(ws: AuthenticatedSocket) {
    if (ws.boardId !== undefined) {
        const room = rooms.get(ws.boardId);
        if (room) {
            room.delete(ws);

            const userStillPresent = Array.from(room).some((s) => s.userId === ws.userId);
            if (!userStillPresent) {
                const leftEvent = JSON.stringify({ type: "user_left_board", userId: ws.userId });
                for (const socket of room) {
                    if (socket.readyState === WebSocket.OPEN) {
                        socket.send(leftEvent);
                    }
                }
            }

            if (room.size === 0) rooms.delete(ws.boardId);
        }
        ws.boardId = undefined;
    }
}

subscriber.subscribe("board-events", (err) => {
    if (err) {
        console.error("Failed to subscribe to Redis:", err);
    } else {
        console.log("Subscribed to board-events channel");
    }
});

subscriber.on("message", (channel, message) => {
    try {
        const event = JSON.parse(message.toString());
        const { boardId, senderId, ...payload } = event;

        const room = rooms.get(boardId);
        if (!room) return;

        for (const socket of room) {
            if (socket.userId !== senderId && socket.readyState === WebSocket.OPEN) {
                socket.send(JSON.stringify(payload));
            }
        }

        if (payload.type === "member_removed") {
            const sockets = [...room].filter((socket) => socket.userId === payload.memberId);
            if (sockets.length) {
                getBoardRole(boardId, payload.memberId)
                    .catch(() => null)
                    .then((role) => {
                        if (role) return;
                        for (const socket of sockets) if (socket.boardId === boardId) leaveRoom(socket);
                    });
            }
        }
        if (payload.type === "board_deleted") {
            for (const socket of [...room]) leaveRoom(socket);
        }
    } catch {
    }
});

const heartbeat = setInterval(() => {
    for (const client of wss.clients) {
        const ws = client as AuthenticatedSocket;
        if (!ws.isAlive) {
            ws.terminate();
            continue;
        }
        ws.isAlive = false;
        ws.ping();
    }
}, 30_000);

function parseCookies(cookieHeader: string): Record<string, string> {
    const cookies: Record<string, string> = {};
    cookieHeader.split(";").forEach((cookie) => {
        const [name, ...rest] = cookie.trim().split("=");
        if (name) cookies[name] = rest.join("=");
    });
    return cookies;
}

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
    console.log(`WS server running on port ${PORT}`);
});

function shutdown() {
    clearInterval(heartbeat);
    for (const client of wss.clients) client.close(1001, "Server restarting");
    server.close();
    Promise.allSettled([subscriber.quit(), prisma.$disconnect()]).finally(() => process.exit(0));
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
