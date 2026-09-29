import prisma from "../../../shared/db/client";
import { publicUser } from "./select";

export const findBoardMember = (boardId: number, userId: number) =>
    prisma.boardMember.findUnique({
        where: { boardId_memberId: { boardId, memberId: userId } },
        include: { user: publicUser },
    });

export const findAssignedCardsInBoard = (boardId: number, userId: number) =>
    prisma.assignedCard.findMany({
        where: {
            userId,
            card: { list: { boardId } },
        },
        include: {
            card: {
                include: {
                    list: { select: { id: true, title: true } },
                },
            },
        },
    });

export const findWorkspaceMembership = (workspaceId: number, userId: number) =>
    prisma.workspaceMember.findUnique({
        where: { workspaceId_memberId: { workspaceId, memberId: userId } },
        include: { user: publicUser },
    });

export const findBoardMembershipsInWorkspace = (workspaceId: number, userId: number) =>
    prisma.boardMember.findMany({
        where: {
            memberId: userId,
            board: { workspaceId },
        },
        include: {
            board: { select: { id: true, title: true, description: true } },
        },
    });

export const findAssignedCardsInWorkspace = (workspaceId: number, userId: number) =>
    prisma.assignedCard.findMany({
        where: {
            userId,
            card: { list: { board: { workspaceId } } },
        },
        include: {
            card: {
                include: {
                    list: {
                        include: {
                            board: { select: { id: true, title: true } },
                        },
                    },
                },
            },
        },
    });

export const findViewerWorkspaceMembership = (workspaceId: number, viewerId: number) =>
    prisma.workspaceMember.findUnique({
        where: { workspaceId_memberId: { workspaceId, memberId: viewerId } },
    });
