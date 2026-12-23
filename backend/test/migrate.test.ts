import type pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrate } from "../src/db/migrate.js";
import { resetDatabase, testPool } from "./helpers.js";

let pool: pg.Pool;

beforeAll(async () => {
  pool = testPool();
  await resetDatabase(pool);
});

afterAll(async () => {
  await pool.end();
});

describe("database", () => {
  it("is reachable", async () => {
    const { rows } = await pool.query<{ one: number }>("SELECT 1 AS one");
    expect(rows[0]?.one).toBe(1);
  });
});

describe("migrate", () => {
  it("applies all migrations on an empty database", async () => {
    expect(await migrate(pool)).toEqual(["001_initial_schema.sql", "002_warning_group_position.sql"]);

    const { rows } = await pool.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public' ORDER BY table_name`,
    );
    expect(rows.map((r) => r.table_name)).toEqual([
      "group_members",
      "groups",
      "members",
      "pairing_runs",
      "pairing_warnings",
      "region_neighbors",
      "regions",
      "schema_migrations",
    ]);
  });

  it("is a no-op when run again", async () => {
    expect(await migrate(pool)).toEqual([]);
  });

  it("gives every domain table a deleted_at column", async () => {
    const { rows } = await pool.query<{ table_name: string }>(
      `SELECT t.table_name FROM information_schema.tables t
       WHERE t.table_schema = 'public' AND t.table_name <> 'schema_migrations'
         AND NOT EXISTS (
           SELECT 1 FROM information_schema.columns c
           WHERE c.table_schema = 'public' AND c.table_name = t.table_name
             AND c.column_name = 'deleted_at')`,
    );
    expect(rows).toEqual([]);
  });

  it("allows one live run per month and keeps soft-deleted runs as history", async () => {
    await pool.query("INSERT INTO pairing_runs (month) VALUES ('2027-04')");
    await expect(pool.query("INSERT INTO pairing_runs (month) VALUES ('2027-04')")).rejects.toThrow(
      /pairing_runs_one_live_per_month/,
    );

    await pool.query("UPDATE pairing_runs SET deleted_at = now() WHERE month = '2027-04'");
    await pool.query("INSERT INTO pairing_runs (month) VALUES ('2027-04')");

    const { rows } = await pool.query<{ live: string; total: string }>(
      `SELECT count(*) FILTER (WHERE deleted_at IS NULL) AS live, count(*) AS total
       FROM pairing_runs WHERE month = '2027-04'`,
    );
    expect(rows[0]).toEqual({ live: "1", total: "2" });
  });

  it("rejects a malformed month", async () => {
    await expect(pool.query("INSERT INTO pairing_runs (month) VALUES ('2027-13')")).rejects.toThrow(
      /check constraint/,
    );
  });
});
