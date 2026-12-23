import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { fakeRepo } from "./fake-repo.js";

describe("GET /api/health", () => {
  it("responds with ok", async () => {
    const res = await request(createApp({ repo: fakeRepo() })).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });
});

describe("error handling", () => {
  it("returns JSON 404 for unknown endpoints", async () => {
    const res = await request(createApp({ repo: fakeRepo() })).get("/api/nope");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { code: "not_found", message: "No such endpoint" } });
  });

  it("returns JSON 500 without leaking details when the repository fails", async () => {
    const app = createApp({
      repo: fakeRepo({
        listMembers: async () => {
          throw new Error("connection refused at 10.0.0.1");
        },
      }),
    });
    const silence = console.error;
    console.error = () => {};
    try {
      const res = await request(app).get("/api/members");
      expect(res.status).toBe(500);
      expect(res.body).toEqual({ error: { code: "internal", message: "Something went wrong" } });
    } finally {
      console.error = silence;
    }
  });
});
