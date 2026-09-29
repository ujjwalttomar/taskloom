import Redis from "ioredis";

let publisher: Redis | null = null;

function getPublisher(): Redis {
    if (!publisher) {
        publisher = new Redis(process.env.REDIS_URL ?? "redis://localhost:6379", {
            maxRetriesPerRequest: 3,
        });
        publisher.on("error", (err) => console.error("[redis] publisher error:", err.message));
    }
    return publisher;
}

export function publishBoardEvent(boardId: number, senderId: number, event: object) {
    getPublisher()
        .publish("board-events", JSON.stringify({ boardId, senderId, ...event }))
        .catch((err) => console.error("[redis] publish failed:", err.message));
}
