import { defineConfig } from "vitest/config";

const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ?? "postgres://offscript:offscript@localhost:5433/offscript_test";

export default defineConfig({
  test: {
    environment: "node",
    // Database tests share one test database, so files run one at a time.
    fileParallelism: false,
    env: { DATABASE_URL: testDatabaseUrl },
  },
});
