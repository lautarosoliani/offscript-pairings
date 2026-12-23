import type pg from "pg";
import request from "supertest";
import type { Express } from "express";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { migrate } from "../src/db/migrate.js";
import { PgRepository, type PairingRun } from "../src/repository.js";
import { loadFixtures } from "../src/seed/fixtures.js";
import { seedDatabase } from "../src/seed/seed.js";
import type { ValidatedFixtures } from "../src/seed/validate.js";
import { resetDatabase, testPool } from "./helpers.js";

let pool: pg.Pool;
let app: Express;
let fixtures: ValidatedFixtures;

const count = async (sql: string): Promise<number> => Number((await pool.query<{ n: string }>(sql)).rows[0]?.n);

beforeAll(async () => {
  pool = testPool();
  fixtures = await loadFixtures();
  app = createApp({ repo: new PgRepository(pool) });
});

beforeEach(async () => {
  await resetDatabase(pool);
  await migrate(pool);
  await seedDatabase(pool, fixtures);
});

afterAll(async () => {
  await pool.end();
});

describe("GET /api/regions", () => {
  it("lists the 5 regions with their neighbors", async () => {
    const res = await request(app).get("/api/regions");
    expect(res.status).toBe(200);
    expect(res.body.regions).toHaveLength(5);
    expect(res.body.regions).toContainEqual({ id: "worcester", name: "Worcester", neighbors: ["metro_west"] });
  });
});

describe("GET /api/members", () => {
  it("lists the 22 members, with handicaps as numbers and Jake's as null", async () => {
    const res = await request(app).get("/api/members");
    expect(res.status).toBe(200);
    expect(res.body.members).toHaveLength(22);
    expect(res.body.members).toContainEqual(expect.objectContaining({ id: "m_001", handicap: 12.4 }));
    expect(res.body.members).toContainEqual(expect.objectContaining({ id: "m_009", handicap: null }));
  });

  it("leaves out soft-deleted members", async () => {
    await pool.query("UPDATE members SET deleted_at = now() WHERE id = 'm_021'");
    const res = await request(app).get("/api/members");
    expect(res.body.members).toHaveLength(21);
  });
});

describe("pairings", () => {
  it("returns 404 before a month is generated", async () => {
    const res = await request(app).get("/api/pairings/2027-04");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("not_found");
  });

  it.each(["2027-4", "2027-13", "april", "2027-04-01"])("rejects the month %s", async (month) => {
    const post = await request(app).post(`/api/pairings/${month}`);
    const get = await request(app).get(`/api/pairings/${month}`);
    expect([post.status, get.status]).toEqual([400, 400]);
    expect(post.body.error.code).toBe("invalid_month");
  });

  it("generates and saves April's groups", async () => {
    const res = await request(app).post("/api/pairings/2027-04");
    expect(res.status).toBe(201);
    const run = res.body as PairingRun;

    expect(run.month).toBe("2027-04");
    expect(run.warnings).toEqual([]);
    expect(run.groups.map((g) => g.position)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(run.groups.flatMap((g) => g.members.map((m) => m.id)).sort()).toEqual(
      fixtures.members.map((m) => m.id).sort(),
    );

    const women = run.groups.find((g) => g.womenOnly)!;
    expect(women.anchorRegion).toEqual({ id: "boston", name: "Boston" });
    expect(women.members.map((m) => m.name)).toEqual(["Lauren Brody", "Megan Donovan", "Priya Shah", "Sarah Kelleher"]);
  });

  it("serves the saved run on GET", async () => {
    const created = await request(app).post("/api/pairings/2027-04");
    const fetched = await request(app).get("/api/pairings/2027-04");
    expect(fetched.status).toBe(200);
    expect(fetched.body).toEqual(created.body);
  });

  it("soft-deletes the previous run when regenerating, keeping it as history", async () => {
    const first = await request(app).post("/api/pairings/2027-04");
    const second = await request(app).post("/api/pairings/2027-04");
    expect(second.body.id).not.toBe(first.body.id);
    expect((await request(app).get("/api/pairings/2027-04")).body.id).toBe(second.body.id);

    expect(await count("SELECT count(*) AS n FROM pairing_runs")).toBe(2);
    expect(await count("SELECT count(*) AS n FROM groups")).toBe(12);
    expect(await count("SELECT count(*) AS n FROM groups WHERE deleted_at IS NULL")).toBe(6);
    expect(await count("SELECT count(*) AS n FROM group_members WHERE deleted_at IS NULL")).toBe(22);

    const history = await request(app).get("/api/pairings/2027-04/history");
    expect(history.body.runs).toEqual([
      expect.objectContaining({ id: second.body.id, deletedAt: null, groupCount: 6 }),
      expect.objectContaining({ id: first.body.id, deletedAt: expect.any(String), groupCount: 6 }),
    ]);
  });

  it("keeps exactly one live run when the same month is generated at the same time", async () => {
    const results = await Promise.all(Array.from({ length: 5 }, () => request(app).post("/api/pairings/2027-04")));
    expect(results.map((r) => r.status)).toEqual([201, 201, 201, 201, 201]);
    expect(await count("SELECT count(*) AS n FROM pairing_runs WHERE deleted_at IS NULL")).toBe(1);
    expect(await count("SELECT count(*) AS n FROM pairing_runs")).toBe(5);
  });

  it("keeps months separate", async () => {
    await request(app).post("/api/pairings/2027-04");
    await request(app).post("/api/pairings/2027-05");
    expect((await request(app).get("/api/pairings/2027-04")).status).toBe(200);
    expect((await request(app).get("/api/pairings/2027-05")).status).toBe(200);
    expect(await count("SELECT count(*) AS n FROM pairing_runs WHERE deleted_at IS NULL")).toBe(2);
  });

  it("saves and returns warnings, linked to their group and member", async () => {
    // A member in a region with no neighbors forces a region relaxation.
    await pool.query("INSERT INTO regions (id, name) VALUES ('cape_cod', 'Cape Cod')");
    await pool.query(
      `INSERT INTO members (id, name, region_id, handicap, gender, group_preference)
       VALUES ('m_100', 'Cody Island', 'cape_cod', 9.0, 'male', 'any')`,
    );

    const res = await request(app).post("/api/pairings/2027-04");
    expect(res.status).toBe(201);
    const run = res.body as PairingRun;
    const warning = run.warnings.find((w) => w.code === "outside_region");
    expect(warning).toMatchObject({ memberId: "m_100", groupPosition: expect.any(Number) });

    const group = run.groups.find((g) => g.position === warning!.groupPosition)!;
    expect(group.members.map((m) => m.id)).toContain("m_100");
  });
});
