import type { Member, Region } from "../domain/types.js";
import { groupSizes } from "./group-sizes.js";
import { RegionGraph } from "./region-graph.js";
import type { PairingGroup, PairingResult, PairingWarning } from "./types.js";

/** Remainders that a region can't turn into 3s and 4s on its own. */
const AWKWARD_REMAINDERS = new Set([1, 2, 5]);
const MAX_GROUP = 4;
const MIN_GROUP = 3;

const byId = (a: Member, b: Member) => a.id.localeCompare(b.id);

interface DraftGroup {
  anchor: string;
  womenOnly: boolean;
  members: Member[];
}

/**
 * Builds this month's groups. Pure and deterministic: the same members and regions,
 * in any order, always give the same groups.
 *
 * Everyone is always placed (rule 4). When the rules can't all be met, they're relaxed in
 * a fixed order (group size, then region; never women-only) and every relaxation is
 * reported as a warning (README, case 5).
 */
export function generatePairings(members: Member[], regions: Region[]): PairingResult {
  const graph = new RegionGraph(regions);
  const sorted = [...members].sort(byId);
  const warnings: PairingWarning[] = [];

  // A women-only preference only makes sense for women; anyone else joins the general pool.
  for (const m of sorted) {
    if (m.groupPreference === "women_only" && m.gender !== "female") {
      warnings.push({
        code: "preference_ignored",
        memberId: m.id,
        message: `${m.name} asked for a women-only group but isn't listed as female; grouped with everyone`,
      });
    }
  }
  const womenOnlyPool = sorted.filter((m) => m.groupPreference === "women_only" && m.gender === "female");
  let generalPool = sorted.filter((m) => !womenOnlyPool.includes(m));

  // If the women-only pool can't make 3s and 4s, bring in the nearest women who chose "any".
  const recruits = recruitForWomenOnly(womenOnlyPool, generalPool, graph);
  generalPool = generalPool.filter((m) => !recruits.includes(m));

  const drafts: DraftGroup[] = [
    ...groupPool([...womenOnlyPool, ...recruits].sort(byId), graph, true),
    ...groupPool(generalPool, graph, false),
  ];

  const regionNames = new Map(regions.map((r) => [r.id, r.name]));
  warnings.push(...relaxationWarnings(drafts, graph, (id) => regionNames.get(id) ?? id));
  const groups: PairingGroup[] = drafts.map((d) => ({
    anchorRegion: d.anchor,
    womenOnly: d.womenOnly,
    memberIds: d.members.map((m) => m.id),
  }));
  return { groups, warnings };
}

/** How many extra people a pool of n needs to split into 3s and 4s. */
function shortfall(n: number): number {
  if (n === 0) return 0;
  if (n === 1) return 2;
  if (n === 2 || n === 5) return 1;
  return 0;
}

function recruitForWomenOnly(womenOnly: Member[], general: Member[], graph: RegionGraph): Member[] {
  const needed = shortfall(womenOnly.length);
  if (needed === 0) return [];
  // A recruit must be able to share an anchor with some women-only member: at most two hops away.
  const nearest = (m: Member) => Math.min(...womenOnly.map((w) => graph.distance(w.region, m.region)));
  return general
    .filter((m) => m.gender === "female" && m.groupPreference === "any" && nearest(m) <= 2)
    .sort((a, b) => nearest(a) - nearest(b) || byId(a, b))
    .slice(0, needed);
}

function groupPool(pool: Member[], graph: RegionGraph, womenOnly: boolean): DraftGroup[] {
  const remaining = [...pool];
  const groups: DraftGroup[] = [];
  const loners: Member[] = [];
  const take = (members: Member[]) => {
    for (const m of members) remaining.splice(remaining.indexOf(m), 1);
  };

  while (remaining.length > 0) {
    // Recomputed every round: the canonical split of what's left, so earlier relaxations don't skew later groups.
    const sizes = groupSizes(remaining.length);
    const seed = hardestToPlace(remaining, graph);
    const group = bestGroupFor(seed, remaining, sizes, graph) ?? largestGroupNear(seed, remaining, graph);

    if (group) {
      take(group.members);
      groups.push({ ...group, womenOnly });
    } else {
      // Nobody else in this person's zone: set aside and attach to an existing group at the end.
      take([seed]);
      loners.push(seed);
    }
  }

  for (const loner of loners) attachLoner(loner, groups, graph, womenOnly);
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

/** Normal path: a group of one of the planned sizes, inside one anchor's zone. */
function bestGroupFor(
  seed: Member,
  pool: Member[],
  sizes: number[],
  graph: RegionGraph,
): Omit<DraftGroup, "womenOnly"> | undefined {
  const regionCounts = countBy(pool, (m) => m.region);
  let best: { score: (number | string)[]; anchor: string; members: Member[] } | undefined;

  for (const anchor of anchorsFor(seed, graph)) {
    const eligible = eligibleFor(anchor, pool, graph);
    for (const size of new Set(sizes)) {
      // A group of 1 isn't a group: lone people are attached to an existing group instead.
      if (size < 2 || eligible.length < size) continue;
      const members = fill(seed, anchor, eligible, size);
      const taken = countBy(members, (m) => m.region);
      const strandedRegions = [...taken].filter(([region, n]) =>
        AWKWARD_REMAINDERS.has((regionCounts.get(region) ?? 0) - n),
      ).length;

      const score = [strandedRegions, taken.size, -size, anchor === seed.region ? 0 : 1, anchor];
      if (!best || compareScores(score, best.score) < 0) best = { score, anchor, members };
    }
  }
  return best && { anchor: best.anchor, members: best.members };
}

/** Size relaxed: the biggest group (2 to 4 people) that still fits one anchor's zone. */
function largestGroupNear(seed: Member, pool: Member[], graph: RegionGraph): Omit<DraftGroup, "womenOnly"> | undefined {
  let best: { anchor: string; eligible: Member[] } | undefined;
  for (const anchor of anchorsFor(seed, graph)) {
    const eligible = eligibleFor(anchor, pool, graph);
    if (!best || eligible.length > best.eligible.length) best = { anchor, eligible };
  }
  if (!best || best.eligible.length < 2) return undefined;
  const size = Math.min(best.eligible.length, MAX_GROUP);
  return { anchor: best.anchor, members: fill(seed, best.anchor, best.eligible, size) };
}

/**
 * Adds someone with nobody nearby to an existing group, in this order of preference:
 * in their zone with room; in their zone (size relaxed); nearest with room (region relaxed); nearest.
 * With no groups at all, they get a group of their own.
 */
function attachLoner(loner: Member, groups: DraftGroup[], graph: RegionGraph, womenOnly: boolean): void {
  if (groups.length === 0) {
    groups.push({ anchor: loner.region, womenOnly, members: [loner] });
    return;
  }
  const rank = (g: DraftGroup) => [
    graph.fitsAnchor(g.anchor, [loner.region]) ? 0 : 1,
    g.members.length < MAX_GROUP ? 0 : 1,
    graph.distance(loner.region, g.anchor),
    g.members.length,
  ];
  const target = groups.reduce((best, g) => (compareScores(rank(g), rank(best)) < 0 ? g : best));
  target.members.push(loner);
}

/** Reports every way the final groups differ from the rules. */
function relaxationWarnings(
  groups: DraftGroup[],
  graph: RegionGraph,
  regionName: (id: string) => string,
): PairingWarning[] {
  const warnings: PairingWarning[] = [];
  groups.forEach((g, groupIndex) => {
    const label = `Group ${groupIndex + 1}`;
    const size = g.members.length;
    if (size === 1) {
      const [m] = g.members as [Member];
      warnings.push({
        code: "no_match",
        groupIndex,
        memberId: m.id,
        message: `${m.name} has nobody they can be grouped with${g.womenOnly ? " (women-only)" : ""}`,
      });
    } else if (size < MIN_GROUP) {
      warnings.push({ code: "small_group", groupIndex, message: `${label} has only ${size} people` });
    } else if (size > MAX_GROUP) {
      warnings.push({ code: "large_group", groupIndex, message: `${label} has ${size} people` });
    }
    for (const m of g.members) {
      if (!graph.fitsAnchor(g.anchor, [m.region])) {
        warnings.push({
          code: "outside_region",
          groupIndex,
          memberId: m.id,
          message: `${m.name} (${regionName(m.region)}) was placed in ${label}, in the ${regionName(g.anchor)} area, outside their own`,
        });
      }
    }
  });
  return warnings;
}

function anchorsFor(seed: Member, graph: RegionGraph): string[] {
  return [seed.region, ...graph.neighborsOf(seed.region)];
}

function eligibleFor(anchor: string, pool: Member[], graph: RegionGraph): Member[] {
  const zone = graph.zone(anchor);
  return pool.filter((m) => zone.has(m.region));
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
