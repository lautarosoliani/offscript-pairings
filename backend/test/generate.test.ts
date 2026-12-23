import { beforeAll, describe, expect, it } from "vitest";
import type { Member, Region } from "../src/domain/types.js";
import { generatePairings } from "../src/pairing/generate.js";
import { PairingConflictError, type PairingResult } from "../src/pairing/types.js";
import { loadFixtures } from "../src/seed/fixtures.js";
import { expectRulesHold, makeMember, makeRegions } from "./pairing-helpers.js";

describe("generatePairings on the April 2027 fixtures", () => {
  let members: Member[];
  let regions: Region[];
  let result: PairingResult;

  beforeAll(async () => {
    ({ members, regions } = await loadFixtures());
    result = generatePairings(members, regions);
  });

  it("meets every rule with no warnings", () => {
    expectRulesHold(result, members, regions);
    expect(result.warnings).toEqual([]);
  });

  it("makes four foursomes and two threesomes", () => {
    expect(result.groups.map((g) => g.memberIds.length).sort()).toEqual([3, 3, 4, 4, 4, 4]);
  });

  it("puts the four women-only members in one foursome anchored on Boston (case 2)", () => {
    const women = result.groups.filter((g) => g.womenOnly);
    expect(women).toEqual([
      { anchorRegion: "boston", womenOnly: true, memberIds: expect.arrayContaining(["m_004", "m_007", "m_015", "m_022"]) },
    ]);
    expect(women[0]?.memberIds).toHaveLength(4);
  });

  it("keeps Nicole and Jess, women set to 'any', in the general pool", () => {
    const general = result.groups.filter((g) => !g.womenOnly).flatMap((g) => g.memberIds);
    expect(general).toEqual(expect.arrayContaining(["m_011", "m_017"]));
  });

  it("groups Dave with Metro West (case 3)", () => {
    const daves = result.groups.find((g) => g.memberIds.includes("m_021"))!;
    const regionOf = new Map(members.map((m) => [m.id, m.region]));
    expect(daves.memberIds.map((id) => regionOf.get(id)).sort()).toEqual(["metro_west", "metro_west", "worcester"]);
  });

  it("keeps Boston, North Shore and South Shore 'any' members in their own regions", () => {
    const regionOf = new Map(members.map((m) => [m.id, m.region]));
    const singleRegion = result.groups
      .filter((g) => !g.womenOnly && g.memberIds.length === 4)
      .map((g) => [...new Set(g.memberIds.map((id) => regionOf.get(id)))]);
    expect(singleRegion.sort()).toEqual([["boston"], ["north_shore"], ["south_shore"]]);
  });

  it("places Jake despite his missing handicap (case 4)", () => {
    expect(result.groups.some((g) => g.memberIds.includes("m_009"))).toBe(true);
  });

  it("gives the same result for any input order", () => {
    const reversed = generatePairings([...members].reverse(), [...regions].reverse());
    const shuffled = generatePairings(
      [...members].sort((a, b) => a.name.localeCompare(b.name)),
      regions,
    );
    expect(reversed).toEqual(result);
    expect(shuffled).toEqual(result);
  });
});

describe("generatePairings on synthetic data", () => {
  it("returns no groups for no members", () => {
    expect(generatePairings([], makeRegions({ a: [] }))).toEqual({ groups: [], warnings: [] });
  });

  it("splits one region of 7 into a foursome and a threesome", () => {
    const regions = makeRegions({ a: [] });
    const members = Array.from({ length: 7 }, () => makeMember("a"));
    const result = generatePairings(members, regions);
    expectRulesHold(result, members, regions);
    expect(result.groups.map((g) => g.memberIds.length)).toEqual([4, 3]);
  });

  it("borrows from a neighbor instead of stranding a small region", () => {
    // b has 2 people and only neighbors a; a has 5. Best split: 4 + 3 across the two.
    const regions = makeRegions({ a: ["b"] });
    const members = [...Array.from({ length: 5 }, () => makeMember("a")), makeMember("b"), makeMember("b")];
    const result = generatePairings(members, regions);
    expectRulesHold(result, members, regions);
    expect(result.groups).toHaveLength(2);
  });

  it("never mixes regions that are two hops apart", () => {
    // a - hub - c: a and c can only share a group anchored on the hub.
    const regions = makeRegions({ hub: ["a", "c"] });
    const members = [...Array.from({ length: 3 }, () => makeMember("a")), ...Array.from({ length: 3 }, () => makeMember("c"))];
    const result = generatePairings(members, regions);
    expectRulesHold(result, members, regions);
  });

  it("throws a PairingConflictError when no valid group exists (iteration 4 relaxes rules instead)", () => {
    const regions = makeRegions({ a: [], b: [] });
    const members = [makeMember("a"), makeMember("a"), makeMember("b"), makeMember("b")];
    expect(() => generatePairings(members, regions)).toThrow(PairingConflictError);
  });
});
