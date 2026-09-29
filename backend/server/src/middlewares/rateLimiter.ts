import { rateLimit } from "express-rate-limit";

const limiter = (windowMinutes: number, limit: number, message: string) =>
    rateLimit({
        windowMs: windowMinutes * 60 * 1000,
        limit,
        standardHeaders: "draft-7",
        legacyHeaders: false,
        message: { message },
        skip: () => process.env.NODE_ENV === "test",
    });

export const apiLimiter = limiter(15, 300, "Too many requests, please slow down and try again in a few minutes");

export const loginLimiter = limiter(15, 30, "Too many login attempts, please try again in a few minutes");

export const inviteLimiter = limiter(60, 20, "Too many invites sent, please try again later");
