import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { as, anon, createBoardFixture } from "./helpers";

let fixture: Awaited<ReturnType<typeof createBoardFixture>>;
let apiRequestsSoFar = 0;

beforeAll(async () => {
    fixture = await createBoardFixture();
    process.env.NODE_ENV = "development";
});
afterAll(() => {
    process.env.NODE_ENV = "test";
});

describe("rate limiting", () => {
    it("invites: 20 per hour, then 429 with Retry-After", async () => {
        const { admin, workspace } = fixture;
        const send = (i: number) => as(admin).post(`/api/workspaces/${workspace.id}/invites`, { email: `rl-${Date.now()}-${i}@test.dev` });
        for (let i = 0; i < 20; i++) await send(i).expect(200);
        const res = await send(20).expect(429);
        apiRequestsSoFar += 21;
        expect(res.body.message).toMatch(/Too many invites/);
        expect(Number(res.headers["retry-after"])).toBeGreaterThan(0);
    });

    it("login: 30 starts per 15 minutes, then 429, and /auth/me is not affected", async () => {
        for (let i = 0; i < 30; i++) await anon().get("/auth/google").expect(302);
        await anon().get("/auth/google").expect(429);
        await as(fixture.admin).get("/auth/me").expect(200);
    });

    it("everything under /api: 300 per 15 minutes; the 429 keeps CORS headers; /health is never limited", async () => {
        const { admin } = fixture;
        for (let i = apiRequestsSoFar; i < 300; i++) await as(admin).get("/api/workspaces").expect(200);
        const res = await as(admin).get("/api/workspaces").set("Origin", "http://localhost:5173").expect(429);
        expect(res.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
        expect(res.body.message).toMatch(/Too many requests/);
        await anon().get("/health").expect(200);
    });
});
