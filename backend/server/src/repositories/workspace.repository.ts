import prisma from "../../../shared/db/client";
import { publicUser } from "./select";

export const findAllWorkspacesForUser = (userId: number) =>
    prisma.workspace.findMany({
        where: { members: { some: { memberId: userId } } },
        include: { members: { include: { user: publicUser } } },
    });

export const findWorkspaceById = (workspaceId: number, userId: number, allBoards = false) =>
    prisma.workspace.findUnique({
        where: { id: workspaceId },
        include: {
            boards: allBoards ? true : { where: { members: { some: { memberId: userId } } } },
            members: { include: { user: publicUser } },
        },
    });

export const createWorkspace = (data: { name: string; description?: string; userId: number }) =>
    prisma.workspace.create({
        data: {
            name: data.name,
            description: data.description,
            members: { create: { memberId: data.userId, role: "ADMIN" } },
        },
    });

export const updateWorkspace = (workspaceId: number, data: { name?: string; description?: string }) =>
    prisma.workspace.update({ where: { id: workspaceId }, data });

export const deleteWorkspace = (workspaceId: number) =>
    prisma.$transaction(async (tx) => {
        const boards = await tx.board.findMany({ where: { workspaceId }, select: { id: true } });
        await tx.workspace.delete({ where: { id: workspaceId } });
        return boards.map((b) => b.id);
    });

export const findWorkspaceMember = (workspaceId: number, memberId: number) =>
    prisma.workspaceMember.findUnique({
        where: { workspaceId_memberId: { workspaceId, memberId } },
    });

export const updateWorkspaceMemberRole = (workspaceId: number, memberId: number, role: "ADMIN" | "EMPLOYEE") =>
    prisma.workspaceMember.update({
        where: { workspaceId_memberId: { workspaceId, memberId } },
        data: { role },
    });

export const removeMemberFromWorkspace = (workspaceId: number, memberId: number) =>
    prisma.$transaction(async (tx) => {
        const boards = await tx.boardMember.findMany({
            where: { memberId, board: { workspaceId } },
            select: { boardId: true },
        });
        await tx.assignedCard.deleteMany({ where: { userId: memberId, card: { list: { board: { workspaceId } } } } });
        await tx.boardMember.deleteMany({ where: { memberId, board: { workspaceId } } });
        await tx.workspaceMember.delete({ where: { workspaceId_memberId: { workspaceId, memberId } } });
        return boards.map((b) => b.boardId);
    });

export const findBoardsWithMembership = (workspaceId: number, memberId: number) =>
    prisma.board.findMany({
        where: { workspaceId },
        select: { id: true, members: { where: { memberId }, select: { boardId: true, memberId: true, role: true } } },
    });

export const countWorkspaceAdmins = (workspaceId: number) =>
    prisma.workspaceMember.count({ where: { workspaceId, role: "ADMIN" } });
