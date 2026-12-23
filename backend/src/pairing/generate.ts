import type { Member, Region } from "../domain/types.js";
import { groupSizes } from "./group-sizes.js";
import { RegionGraph } from "./region-graph.js";
import { PairingConflictError, type PairingGroup, type PairingResult } from "./types.js";

/** Remainders that a region can't turn into 3s and 4s on its own. */
const AWKWARD_REMAINDERS = new Set([1, 2, 5]);

const byId = (a: Member, b: Member) => a.id.localeCompare(b.id);

/**
 * Builds this month's groups. Pure and deterministic: the same members and regions,
 * in any order, always give the same groups.
 */
export function generatePairings(members: Member[], regions: Region[]): PairingResult {
  const graph = new RegionGraph(regions);
  const sorted = [...members].sort(byId);

  // README, case 2: women-only members are grouped in their own pool.
  const womenOnly = sorted.filter((m) => m.groupPreference === "women_only");
  const everyoneElse = sorted.filter((m) => m.groupPreference !== "women_only");

  const groups = [
    ...groupPool(womenOnly, graph).map((g) => ({ ...g, womenOnly: true })),
    ...groupPool(everyoneElse, graph),
  ];
  return { groups, warnings: [] };
}

interface Candidate {
  anchor: string;
  members: Member[];
  /** Lower is better, compared element by element. */
  score: (number | string)[];
}

function groupPool(pool: Member[], graph: RegionGraph): PairingGroup[] {
  const remaining = [...pool];
  const sizes = groupSizes(remaining.length);
  const groups: PairingGroup[] = [];

  while (remaining.length > 0) {
    const seed = hardestToPlace(remaining, graph);
    const best = bestGroupFor(seed, remaining, sizes, graph);
    if (!best) {
      throw new PairingConflictError(
        `No valid group for ${seed.id} (${seed.name}) with sizes [${sizes.join(", ")}]`,
      );
    }

    sizes.splice(sizes.indexOf(best.members.length), 1);
    for (const m of best.members) remaining.splice(remaining.indexOf(m), 1);
    groups.push({ anchorRegion: best.anchor, womenOnly: false, memberIds: best.members.map((m) => m.id) });
  }
  return groups;
}

/** The member with the fewest people within reach (own region plus neighbors). Ties go to the lowest id. */
function hardestToPlace(pool: Member[], graph: RegionGraph): Member {
  const reach = (m: Member) => {
    const zone = graph.zone(m.region);
    return pool.filter((other) => zone.has(other.region)).length;
  };
  return pool.reduce((best, m) => (reach(m) < reach(best) ? m : best));
}

function bestGroupFor(seed: Member, pool: Member[], sizes: number[], graph: RegionGraph): Candidate | undefined {
  const regionCounts = countBy(pool, (m) => m.region);
  const anchors = [seed.region, ...graph.neighborsOf(seed.region)];
  const candidates: Candidate[] = [];

  for (const anchor of anchors) {
    const zone = graph.zone(anchor);
    const eligible = pool.filter((m) => zone.has(m.region));

    for (const size of new Set(sizes)) {
      if (eligible.length < size) continue;
      const members = fill(seed, anchor, eligible, size);
      const taken = countBy(members, (m) => m.region);

      const strandedRegions = [...taken].filter(([region, n]) =>
        AWKWARD_REMAINDERS.has((regionCounts.get(region) ?? 0) - n),
      ).length;

      candidates.push({
        anchor,
        members,
        score: [strandedRegions, taken.size, -size, anchor === seed.region ? 0 : 1, anchor],
      });
    }
  }

  return candidates.sort((a, b) => compareScores(a.score, b.score))[0];
}

/** The seed, then people from the seed's region, then the anchor's region, then other neighbors; each by id. */
function fill(seed: Member, anchor: string, eligible: Member[], size: number): Member[] {
  const rank = (m: Member) => (m.region === seed.region ? 0 : m.region === anchor ? 1 : 2);
  const others = eligible
    .filter((m) => m !== seed)
    .sort((a, b) => rank(a) - rank(b) || a.region.localeCompare(b.region) || byId(a, b));
  return [seed, ...others.slice(0, size - 1)];
}

function countBy<T>(items: T[], key: (item: T) => string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(key(item), (counts.get(key(item)) ?? 0) + 1);
  return counts;
}

function compareScores(a: (number | string)[], b: (number | string)[]): number {
  for (let i = 0; i < a.length; i++) {
    const x = a[i]!;
    const y = b[i]!;
    if (x === y) continue;
    return typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
  }
  return 0;
}
