import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.js";

describe("loadConfig", () => {
  it("uses defaults when env is empty", () => {
    expect(loadConfig({})).toEqual({
      port: 3000,
      databaseUrl: "postgres://offscript:offscript@localhost:5433/offscript",
    });
  });

  it("reads PORT and DATABASE_URL", () => {
    expect(loadConfig({ PORT: "4000", DATABASE_URL: "postgres://x" })).toEqual({
      port: 4000,
      databaseUrl: "postgres://x",
    });
  });

  it("rejects an invalid PORT", () => {
    expect(() => loadConfig({ PORT: "abc" })).toThrow("Invalid PORT");
  });
});
