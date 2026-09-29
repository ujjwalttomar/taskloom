import { AppError } from "./AppError";

export function parseId(value: unknown, name = "id"): number {
    const id = Number(value);
    if (!Number.isInteger(id) || id <= 0) throw new AppError(400, `Invalid ${name}`);
    return id;
}
