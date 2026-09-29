import { vi, afterAll } from "vitest";
import prisma from "../../shared/db/client";

vi.mock("../src/redis", () => ({ publishBoardEvent: vi.fn() }));
vi.mock("../src/utils/sendEmail", () => ({ sendEmail: vi.fn().mockResolvedValue(undefined) }));

afterAll(async () => {
    await prisma.$disconnect();
});
