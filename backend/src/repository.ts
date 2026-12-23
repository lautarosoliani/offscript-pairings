import type pg from "pg";
import type { GroupPreference, Member, Region } from "./domain/types.js";
import type { PairingResult, PairingWarningCode } from "./pairing/types.js";

export interface RunMember {
  id: string;
  name: string;
  region: string;
  handicap: number | null;
  gender: string;
  groupPreference: GroupPreference;
}

export interface RunGroup {
  position: number;
  anchorRegion: { id: string; name: string };
  womenOnly: boolean;
  members: RunMember[];
}

export interface RunWarning {
  code: PairingWarningCode;
  message: string;
  groupPosition: number | null;
  memberId: string | null;
}

export interface PairingRun {
  id: string;
  month: string;
  createdAt: string;
  groups: RunGroup[];
  warnings: RunWarning[];
}

export interface RunSummary {
  id: string;
  month: string;
  createdAt: string;
  deletedAt: string | null;
  groupCount: number;
}

export interface Repository {
  listRegions(): Promise<Region[]>;
  listMembers(): Promise<Member[]>;
  /** Soft-deletes the month's live run (if any) and saves this one as the live run. */
  saveRun(month: string, result: PairingResult): Promise<PairingRun>;
  getLiveRun(month: string): Promise<PairingRun | null>;
  listRuns(month: string): Promise<RunSummary[]>;
}

const toNumberOrNull = (v: string | null): number | null => (v === null ? null : Number(v));

export class PgRepository implements Repository {
  constructor(private readonly pool: pg.Pool) {}

  async listRegions(): Promise<Region[]> {
    const { rows } = await this.pool.query<{ id: string; name: string; neighbors: string[] }>(`
      SELECT r.id, r.name,
             COALESCE(array_agg(n.neighbor_id ORDER BY n.neighbor_id)
                      FILTER (WHERE n.neighbor_id IS NOT NULL), '{}') AS neighbors
      FROM regions r
      LEFT JOIN region_neighbors n ON n.region_id = r.id AND n.deleted_at IS NULL
      WHERE r.deleted_at IS NULL
      GROUP BY r.id, r.name
      ORDER BY r.id`);
    return rows;
  }

  async listMembers(): Promise<Member[]> {
    const { rows } = await this.pool.query<{
      id: string; name: string; region: string; handicap: string | null; gender: string; group_preference: GroupPreference;
    }>(`
      SELECT id, name, region_id AS region, handicap, gender, group_preference
      FROM members WHERE deleted_at IS NULL ORDER BY id`);
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      region: r.region,
      handicap: toNumberOrNull(r.handicap),
      gender: r.gender,
      groupPreference: r.group_preference,
    }));
  }

  async saveRun(month: string, result: PairingResult): Promise<PairingRun> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      // Serializes concurrent generations of the same month, so exactly one run ends up live.
      await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [month]);

      // Soft-delete the previous live run and everything under it.
      const { rows: previous } = await client.query<{ id: string }>(
        "UPDATE pairing_runs SET deleted_at = now() WHERE month = $1 AND deleted_at IS NULL RETURNING id",
        [month],
      );
      const previousIds = previous.map((r) => r.id);
      if (previousIds.length > 0) {
        await client.query(
          `UPDATE group_members SET deleted_at = now()
           WHERE deleted_at IS NULL AND group_id IN (SELECT id FROM groups WHERE run_id = ANY($1))`,
          [previousIds],
        );
        await client.query("UPDATE groups SET deleted_at = now() WHERE deleted_at IS NULL AND run_id = ANY($1)", [previousIds]);
        await client.query("UPDATE pairing_warnings SET deleted_at = now() WHERE deleted_at IS NULL AND run_id = ANY($1)", [previousIds]);
      }

      const { rows: [run] } = await client.query<{ id: string }>(
        "INSERT INTO pairing_runs (month) VALUES ($1) RETURNING id",
        [month],
      );
      const runId = run!.id;

      for (const [i, group] of result.groups.entries()) {
        const { rows: [row] } = await client.query<{ id: string }>(
          "INSERT INTO groups (run_id, position, anchor_region_id, women_only) VALUES ($1, $2, $3, $4) RETURNING id",
          [runId, i + 1, group.anchorRegion, group.womenOnly],
        );
        await client.query(
          "INSERT INTO group_members (group_id, member_id) SELECT $1, unnest($2::text[])",
          [row!.id, group.memberIds],
        );
      }
      for (const w of result.warnings) {
        await client.query(
          "INSERT INTO pairing_warnings (run_id, code, message, member_id, group_position) VALUES ($1, $2, $3, $4, $5)",
          [runId, w.code, w.message, w.memberId ?? null, w.groupIndex === undefined ? null : w.groupIndex + 1],
        );
      }

      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }

    const saved = await this.getLiveRun(month);
    if (!saved) throw new Error(`Run for ${month} was saved but can't be read back`);
    return saved;
  }

  async getLiveRun(month: string): Promise<PairingRun | null> {
    const { rows: [run] } = await this.pool.query<{ id: string; month: string; created_at: Date }>(
      "SELECT id, month, created_at FROM pairing_runs WHERE month = $1 AND deleted_at IS NULL",
      [month],
    );
    if (!run) return null;

    const { rows: memberRows } = await this.pool.query<{
      position: number; anchor_id: string; anchor_name: string; women_only: boolean;
      id: string; name: string; region: string; handicap: string | null; gender: string; group_preference: GroupPreference;
    }>(`
      SELECT g.position, g.anchor_region_id AS anchor_id, r.name AS anchor_name, g.women_only,
             m.id, m.name, m.region_id AS region, m.handicap, m.gender, m.group_preference
      FROM groups g
      JOIN regions r ON r.id = g.anchor_region_id
      JOIN group_members gm ON gm.group_id = g.id AND gm.deleted_at IS NULL
      JOIN members m ON m.id = gm.member_id
      WHERE g.run_id = $1 AND g.deleted_at IS NULL
      ORDER BY g.position, m.name`,
      [run.id],
    );
    // Members soft-deleted after the run was generated still show: the run is a record of what was sent.

    const groups = new Map<number, RunGroup>();
    for (const r of memberRows) {
      let group = groups.get(r.position);
      if (!group) {
        group = { position: r.position, anchorRegion: { id: r.anchor_id, name: r.anchor_name }, womenOnly: r.women_only, members: [] };
        groups.set(r.position, group);
      }
      group.members.push({
        id: r.id, name: r.name, region: r.region, handicap: toNumberOrNull(r.handicap),
        gender: r.gender, groupPreference: r.group_preference,
      });
    }

    const { rows: warningRows } = await this.pool.query<{
      code: PairingWarningCode; message: string; group_position: number | null; member_id: string | null;
    }>(
      `SELECT code, message, group_position, member_id FROM pairing_warnings
       WHERE run_id = $1 AND deleted_at IS NULL ORDER BY group_position NULLS FIRST, created_at, id`,
      [run.id],
    );

    return {
      id: run.id,
      month: run.month,
      createdAt: run.created_at.toISOString(),
      groups: [...groups.values()],
      warnings: warningRows.map((w) => ({
        code: w.code, message: w.message, groupPosition: w.group_position, memberId: w.member_id,
      })),
    };
  }

  async listRuns(month: string): Promise<RunSummary[]> {
    const { rows } = await this.pool.query<{ id: string; month: string; created_at: Date; deleted_at: Date | null; group_count: string }>(`
      SELECT p.id, p.month, p.created_at, p.deleted_at, count(g.id) AS group_count
      FROM pairing_runs p LEFT JOIN groups g ON g.run_id = p.id
      WHERE p.month = $1
      GROUP BY p.id
      ORDER BY p.created_at DESC, p.id`,
      [month],
    );
    return rows.map((r) => ({
      id: r.id,
      month: r.month,
      createdAt: r.created_at.toISOString(),
      deletedAt: r.deleted_at?.toISOString() ?? null,
      groupCount: Number(r.group_count),
    }));
  }
}
