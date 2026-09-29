import { execSync } from "child_process";

export default function setup() {
    execSync("npx prisma db push --skip-generate --schema=../shared/db/prisma/schema.prisma", {
        env: process.env,
        stdio: "pipe",
    });
}
