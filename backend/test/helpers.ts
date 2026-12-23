import type pg from "pg";
import { createPool } from "../src/db/pool.js";

export function testPool(): pg.Pool {
  const url = process.env.DATABASE_URL;
  if (!url?.includes("_test")) {
    throw new Error(`Refusing to run database tests against a non-test database: ${url}`);
  }
  return createPool(url);
}

/** Drops everything in the test database so each suite starts from an empty schema. */
export async function resetDatabase(pool: pg.Pool): Promise<void> {
  await pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
}
