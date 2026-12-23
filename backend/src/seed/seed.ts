import type pg from "pg";
import type { Member, Region } from "../domain/types.js";

/**
 * Writes regions, neighbors and members in one transaction. Safe to run repeatedly:
 * rows are upserted (and undeleted), and rows missing from the input are soft-deleted.
 */
export async function seedDatabase(
  pool: pg.Pool,
  data: { regions: Region[]; members: Member[] },
): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    for (const r of data.regions) {
      await client.query(
        `INSERT INTO regions (id, name) VALUES ($1, $2)
         ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, deleted_at = NULL`,
        [r.id, r.name],
      );
    }
    const regionIds = data.regions.map((r) => r.id);
    await client.query(
      "UPDATE regions SET deleted_at = now() WHERE deleted_at IS NULL AND NOT (id = ANY($1))",
      [regionIds],
    );

    const pairs = data.regions.flatMap((r) => r.neighbors.map((n) => [r.id, n] as const));
    for (const [regionId, neighborId] of pairs) {
      await client.query(
        `INSERT INTO region_neighbors (region_id, neighbor_id) VALUES ($1, $2)
         ON CONFLICT (region_id, neighbor_id) DO UPDATE SET deleted_at = NULL`,
        [regionId, neighborId],
      );
    }
    await client.query(
      `UPDATE region_neighbors SET deleted_at = now()
       WHERE deleted_at IS NULL
         AND NOT ((region_id, neighbor_id) IN (SELECT * FROM unnest($1::text[], $2::text[])))`,
      [pairs.map((p) => p[0]), pairs.map((p) => p[1])],
    );

    for (const m of data.members) {
      await client.query(
        `INSERT INTO members (id, name, region_id, handicap, gender, group_preference)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name, region_id = EXCLUDED.region_id, handicap = EXCLUDED.handicap,
           gender = EXCLUDED.gender, group_preference = EXCLUDED.group_preference, deleted_at = NULL`,
        [m.id, m.name, m.region, m.handicap, m.gender, m.groupPreference],
      );
    }
    await client.query(
      "UPDATE members SET deleted_at = now() WHERE deleted_at IS NULL AND NOT (id = ANY($1))",
      [data.members.map((m) => m.id)],
    );

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
