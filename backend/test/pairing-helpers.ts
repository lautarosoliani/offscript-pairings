import type { Member, Region } from "../src/domain/types.js";
import { RegionGraph } from "../src/pairing/region-graph.js";
import type { PairingResult } from "../src/pairing/types.js";
import { expect } from "vitest";

let nextId = 1;
export function makeMember(region: string, overrides: Partial<Member> = {}): Member {
  const id = overrides.id ?? `t_${String(nextId++).padStart(3, "0")}`;
  return { id, name: id, region, handicap: 10, gender: "male", groupPreference: "any", ...overrides };
}

export function makeRegions(edges: Record<string, string[]>): Region[] {
  const ids = new Set([...Object.keys(edges), ...Object.values(edges).flat()]);
  return [...ids].map((id) => ({
    id,
    name: id,
    neighbors: [...ids].filter((other) => edges[id]?.includes(other) || edges[other]?.includes(id)),
  }));
}

/** Checks the four pairing rules (README decisions) hold for a result. */
export function expectRulesHold(result: PairingResult, members: Member[], regions: Region[]): void {
  const graph = new RegionGraph(regions);
  const byId = new Map(members.map((m) => [m.id, m]));

  // Rule 4: everyone placed exactly once.
  const placed = result.groups.flatMap((g) => g.memberIds);
  expect([...placed].sort()).toEqual(members.map((m) => m.id).sort());

  for (const group of result.groups) {
    const groupMembers = group.memberIds.map((id) => byId.get(id)!);
    // Rule 1: foursomes where possible, threesomes otherwise.
    expect([3, 4]).toContain(groupMembers.length);
    // Rule 2: everyone is in the anchor region or a neighbor.
    expect(graph.fitsAnchor(group.anchorRegion, groupMembers.map((m) => m.region))).toBe(true);
    // Rule 3: a group with a women-only member contains only women.
    if (groupMembers.some((m) => m.groupPreference === "women_only")) {
      expect(group.womenOnly).toBe(true);
      expect(groupMembers.every((m) => m.gender === "female")).toBe(true);
    }
  }
}

/**
 * The guarantees that hold for any input, independent of the algorithm's own warning code:
 * everyone is placed once, women-only is never broken, and every size or region break is warned.
 */
export function expectInvariants(result: PairingResult, members: Member[], regions: Region[]): void {
  const graph = new RegionGraph(regions);
  const byId = new Map(members.map((m) => [m.id, m]));

  const placed = result.groups.flatMap((g) => g.memberIds);
  expect([...placed].sort()).toEqual(members.map((m) => m.id).sort());

  result.groups.forEach((group, groupIndex) => {
    const groupMembers = group.memberIds.map((id) => byId.get(id)!);
    const warned = (code: string, memberId?: string) =>
      result.warnings.some(
        (w) => w.code === code && w.groupIndex === groupIndex && (memberId === undefined || w.memberId === memberId),
      );

    const hasWomenOnlyMember = groupMembers.some((m) => m.groupPreference === "women_only" && m.gender === "female");
    if (hasWomenOnlyMember) expect(group.womenOnly).toBe(true);
    if (group.womenOnly) expect(groupMembers.every((m) => m.gender === "female")).toBe(true);

    const size = groupMembers.length;
    if (size === 1) expect(warned("no_match")).toBe(true);
    if (size === 2) expect(warned("small_group")).toBe(true);
    if (size > 4) expect(warned("large_group")).toBe(true);
    for (const m of groupMembers) {
      if (!graph.fitsAnchor(group.anchorRegion, [m.region])) expect(warned("outside_region", m.id)).toBe(true);
    }
  });
}
