import prisma from "../../../shared/db/client";

export const findAllLists = (boardId: number) =>
    prisma.list.findMany({
        where: { boardId },
        orderBy: { order: "asc" },
        include: { cards: { orderBy: { order: "asc" } } },
    });

export const findListInBoard = (boardId: number, listId: number) =>
    prisma.list.findFirst({ where: { id: listId, boardId } });

export const findNextList = (boardId: number, order: number, excludeListId: number) =>
    prisma.list.findFirst({ where: { boardId, order: { gt: order }, id: { not: excludeListId } }, orderBy: { order: "asc" } });

export const findPrevList = (boardId: number, order: number, excludeListId: number) =>
    prisma.list.findFirst({ where: { boardId, order: { lt: order }, id: { not: excludeListId } }, orderBy: { order: "desc" } });

export const findLastListInBoard = (boardId: number) =>
    prisma.list.findFirst({ where: { boardId }, orderBy: { order: "desc" } });

export const createList = (data: { title: string; boardId: number; order: number }) =>
    prisma.list.create({ data });

export const updateListInBoard = async (boardId: number, listId: number, data: { title?: string; order?: number }) => {
    const { count } = await prisma.list.updateMany({ where: { id: listId, boardId }, data });
    return count === 0 ? null : prisma.list.findUnique({ where: { id: listId } });
};

export const deleteListInBoard = async (boardId: number, listId: number) => {
    const { count } = await prisma.list.deleteMany({ where: { id: listId, boardId } });
    return count > 0;
};
