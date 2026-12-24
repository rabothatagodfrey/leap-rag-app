import { defineConfig } from "vitest/config";

// Tests run without a database, network or AI model: only the app's own logic.
export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    env: {
      BETTER_AUTH_SECRET: "test-secret-that-is-at-least-32-characters-long",
      BETTER_AUTH_URL: "http://localhost:3000",
      WEB_URL: "http://localhost:3000",
      AI_PROVIDER: "lmstudio",
    },
    testTimeout: 15_000,
  },
});
