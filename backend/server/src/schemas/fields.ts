import { z } from "zod";

export const nameField = (label: string, max = 120) =>
    z.string()
        .trim()
        .min(1, `${label} is required`)
        .max(max, `${label} must be at most ${max} characters`);

export const descriptionField = z.string().max(5000, "Description must be at most 5000 characters");

export const commentTextField = z.string()
    .trim()
    .min(1, "Comment text is missing")
    .max(2000, "Comment must be at most 2000 characters");
