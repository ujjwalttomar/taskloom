import { defineConfig } from "vitest/config";
import { config as loadEnvFile } from "dotenv";

loadEnvFile({ path: ".env.test", quiet: true });

const url = process.env.TEST_DATABASE_URL;
if (!url) {
    throw new Error("TEST_DATABASE_URL is not set. Create backend/server/.env.test (see .env.test.example).");
}
const { hostname, pathname } = new URL(url);
if (!["localhost", "127.0.0.1"].includes(hostname) || !pathname.endsWith("_test")) {
    throw new Error(`Refusing to run tests: TEST_DATABASE_URL must be a local *_test database (got ${hostname}${pathname}).`);
}

Object.assign(process.env, {
    NODE_ENV: "test",
    DATABASE_URL: url,
    DIRECT_URL: url,
    JWT_SECRET: "test-secret-not-used-anywhere-else",
    FRONTEND_URL: "http://localhost:5173",
    GOOGLE_CLIENT_ID: "test-client-id",
    GOOGLE_CLIENT_SECRET: "test-client-secret",
    GOOGLE_REDIRECT_URI: "http://localhost:3000/auth/google/callback",
    RESEND_API_KEY: "",
});

export default defineConfig({
    test: {
        globalSetup: ["tests/globalSetup.ts"],
        setupFiles: ["tests/setup.ts"],
        fileParallelism: false,
        testTimeout: 15000,
    },
});
