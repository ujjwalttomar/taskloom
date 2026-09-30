import { describe, it, expect, vi, afterEach } from "vitest";

async function freshApp(hops?: string) {
    vi.resetModules();
    if (hops === undefined) delete process.env.TRUST_PROXY_HOPS;
    else process.env.TRUST_PROXY_HOPS = hops;
    return (await import("../src/app")).default;
}

describe("trust proxy", () => {
    afterEach(() => { delete process.env.TRUST_PROXY_HOPS; });

    it("defaults to one proxy hop", async () => {
        expect((await freshApp()).get("trust proxy")).toBe(1);
    });

    it("follows TRUST_PROXY_HOPS", async () => {
        expect((await freshApp("2")).get("trust proxy")).toBe(2);
    });

    it("falls back to one hop for an invalid value", async () => {
        expect((await freshApp("abc")).get("trust proxy")).toBe(1);
    });
});
