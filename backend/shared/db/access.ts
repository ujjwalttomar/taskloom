import prisma from "./client";

export type BoardRole = "ADMIN" | "EMPLOYEE";

export async function getBoardRole(boardId: number, userId: number): Promise<BoardRole | null> {
    const board = await prisma.board.findUnique({
        where: { id: boardId },
        select: {
            members: { where: { memberId: userId }, select: { role: true } },
            workspace: { select: { members: { where: { memberId: userId }, select: { role: true } } } },
        },
    });
    if (!board) return null;
    if (board.workspace.members[0]?.role === "ADMIN") return "ADMIN";
    return board.members[0]?.role ?? null;
}
