import type pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrate } from "../src/db/migrate.js";
import { loadFixtures } from "../src/seed/fixtures.js";
import { seedDatabase } from "../src/seed/seed.js";
import type { ValidatedFixtures } from "../src/seed/validate.js";
import { resetDatabase, testPool } from "./helpers.js";

let pool: pg.Pool;
let fixtures: ValidatedFixtures;

const count = async (sql: string): Promise<number> => {
  const { rows } = await pool.query<{ n: string }>(sql);
  return Number(rows[0]?.n);
};

beforeAll(async () => {
  pool = testPool();
  await resetDatabase(pool);
  await migrate(pool);
  fixtures = await loadFixtures();
});

afterAll(async () => {
  await pool.end();
});

describe("seedDatabase", () => {
  it("loads the fixtures", async () => {
    await seedDatabase(pool, fixtures);
    expect(await count("SELECT count(*) AS n FROM regions WHERE deleted_at IS NULL")).toBe(5);
    expect(await count("SELECT count(*) AS n FROM region_neighbors WHERE deleted_at IS NULL")).toBe(8);
    expect(await count("SELECT count(*) AS n FROM members WHERE deleted_at IS NULL")).toBe(22);
  });

  it("stores a missing handicap as NULL", async () => {
    const { rows } = await pool.query("SELECT handicap FROM members WHERE id = 'm_009'");
    expect(rows[0]).toEqual({ handicap: null });
  });

  it("doesn't duplicate anything when run again", async () => {
    await seedDatabase(pool, fixtures);
    expect(await count("SELECT count(*) AS n FROM regions")).toBe(5);
    expect(await count("SELECT count(*) AS n FROM region_neighbors")).toBe(8);
    expect(await count("SELECT count(*) AS n FROM members")).toBe(22);
  });

  it("soft-deletes members that are no longer in the fixtures, and restores them when they return", async () => {
    const withoutDave = { ...fixtures, members: fixtures.members.filter((m) => m.id !== "m_021") };
    await seedDatabase(pool, withoutDave);

    const { rows } = await pool.query<{ deleted_at: Date | null }>("SELECT deleted_at FROM members WHERE id = 'm_021'");
    expect(rows[0]?.deleted_at).toBeInstanceOf(Date);
    expect(await count("SELECT count(*) AS n FROM members WHERE deleted_at IS NULL")).toBe(21);
    expect(await count("SELECT count(*) AS n FROM members")).toBe(22);

    await seedDatabase(pool, fixtures);
    expect(await count("SELECT count(*) AS n FROM members WHERE deleted_at IS NULL")).toBe(22);
  });

  it("soft-deletes neighbor links that are no longer in the fixtures", async () => {
    const regions = fixtures.regions.map((r) =>
      r.id === "worcester" ? { ...r, neighbors: [] } : { ...r, neighbors: r.neighbors.filter((n) => n !== "worcester") },
    );
    await seedDatabase(pool, { ...fixtures, regions });
    expect(await count("SELECT count(*) AS n FROM region_neighbors WHERE deleted_at IS NULL")).toBe(6);
    expect(await count("SELECT count(*) AS n FROM region_neighbors")).toBe(8);

    await seedDatabase(pool, fixtures);
    expect(await count("SELECT count(*) AS n FROM region_neighbors WHERE deleted_at IS NULL")).toBe(8);
  });

  it("rolls back everything if one row fails", async () => {
    const broken = { ...fixtures, members: [...fixtures.members, { ...fixtures.members[0]!, id: "m_999", region: "atlantis" }] };
    await expect(seedDatabase(pool, broken)).rejects.toThrow();
    expect(await count("SELECT count(*) AS n FROM members WHERE id = 'm_999'")).toBe(0);
  });
});
