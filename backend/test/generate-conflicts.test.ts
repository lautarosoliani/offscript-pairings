import { describe, expect, it } from "vitest";
import type { Member, Region } from "../src/domain/types.js";
import { generatePairings } from "../src/pairing/generate.js";
import { expectInvariants, makeMember, makeRegions } from "./pairing-helpers.js";

const woman = (region: string, overrides: Partial<Member> = {}) =>
  makeMember(region, { gender: "female", groupPreference: "women_only", ...overrides });
const anyWoman = (region: string) => makeMember(region, { gender: "female" });
const men = (region: string, n: number) => Array.from({ length: n }, () => makeMember(region));
const codes = (r: ReturnType<typeof generatePairings>) => r.warnings.map((w) => w.code).sort();

function run(members: Member[], regions: Region[]) {
  const result = generatePairings(members, regions);
  expectInvariants(result, members, regions);
  return result;
}

describe("group size relaxed before region", () => {
  it("makes two pairs instead of mixing regions that aren't near each other", () => {
    const result = run([...men("a", 2), ...men("b", 2)], makeRegions({ a: [], b: [] }));
    expect(result.groups.map((g) => g.anchorRegion).sort()).toEqual(["a", "b"]);
    expect(codes(result)).toEqual(["small_group", "small_group"]);
  });

  it("splits 5 people in one region into a threesome and a pair", () => {
    const result = run(men("a", 5), makeRegions({ a: [] }));
    expect(result.groups.map((g) => g.memberIds.length).sort()).toEqual([2, 3]);
    expect(codes(result)).toEqual(["small_group"]);
  });
});

describe("someone with nobody nearby", () => {
  it("joins the nearest group with room, with an outside_region warning", () => {
    // a - b - c - d: no anchor covers both a and d, so the d member joins the a threesome.
    const loner = makeMember("d");
    const result = run([...men("a", 3), loner], makeRegions({ a: ["b"], b: ["c"], c: ["d"] }));
    expect(result.groups).toHaveLength(1);
    expect(result.groups[0]?.memberIds).toHaveLength(4);
    expect(result.warnings).toEqual([expect.objectContaining({ code: "outside_region", memberId: loner.id })]);
  });

  it("names regions by their name, not their id, in warning messages", () => {
    const regions = makeRegions({ a: [], z: [] }).map((r) => ({ ...r, name: r.id === "a" ? "Alpha" : "Zulu" }));
    const loner = makeMember("z", { name: "Zed" });
    const result = run([...men("a", 3), loner], regions);
    expect(result.warnings[0]?.message).toBe("Zed (Zulu) was placed in Group 1, in the Alpha area, outside their own");
  });

  it("makes a group of 5 when the only group is full, warning about size and region", () => {
    const loner = makeMember("z");
    const result = run([...men("a", 4), loner], makeRegions({ a: [], z: [] }));
    expect(result.groups[0]?.memberIds).toHaveLength(5);
    expect(codes(result)).toEqual(["large_group", "outside_region"]);
  });

  it("is grouped with people in their area rather than with a threesome far away", () => {
    // x neighbors a only. The far threesome has room, but x belongs with a's people.
    const regions = makeRegions({ a: ["x"], far: [] });
    const loner = makeMember("x");
    const result = run([...men("a", 4), ...men("far", 3), loner], regions);
    const lonersGroup = result.groups.find((g) => g.memberIds.includes(loner.id))!;
    expect(lonersGroup.anchorRegion).not.toBe("far");
    expect(result.warnings.some((w) => w.code === "outside_region")).toBe(false);
  });

  it("gets a group of one with a no_match warning when they're the only member", () => {
    const result = run([makeMember("a")], makeRegions({ a: [] }));
    expect(result.groups).toHaveLength(1);
    expect(codes(result)).toEqual(["no_match"]);
  });
});

describe("women-only is never relaxed", () => {
  it("brings in a nearby woman who chose 'any' to complete a women-only group", () => {
    const helper = anyWoman("a");
    const result = run([woman("a"), woman("a"), helper, ...men("a", 3)], makeRegions({ a: [] }));
    const women = result.groups.find((g) => g.womenOnly)!;
    expect(women.memberIds).toContain(helper.id);
    expect(women.memberIds).toHaveLength(3);
    expect(result.warnings).toEqual([]);
  });

  it("doesn't bring in women who are too far away", () => {
    // a - b - c - d: d is three hops from a, so no shared anchor is possible.
    const regions = makeRegions({ a: ["b"], b: ["c"], c: ["d"] });
    const farWoman = anyWoman("d");
    const result = run([woman("a"), woman("a"), farWoman, ...men("d", 2)], regions);
    expect(result.groups.find((g) => g.womenOnly)?.memberIds).not.toContain(farWoman.id);
  });

  it("leaves a women-only member alone rather than grouping her with men", () => {
    const lone = woman("a");
    const result = run([lone, ...men("a", 3)], makeRegions({ a: [] }));
    expect(result.groups.find((g) => g.memberIds.includes(lone.id))?.memberIds).toEqual([lone.id]);
    expect(result.warnings).toEqual([expect.objectContaining({ code: "no_match", memberId: lone.id })]);
  });

  it("keeps women-only pairs apart from men even when regions are far apart", () => {
    const result = run([woman("a"), woman("a"), woman("z"), woman("z"), ...men("a", 4)], makeRegions({ a: [], z: [] }));
    expect(result.groups.filter((g) => g.womenOnly)).toHaveLength(2);
    expect(codes(result)).toEqual(["small_group", "small_group"]);
  });

  it("treats a women-only preference from someone not listed as female as 'any', with a warning", () => {
    const mismatch = makeMember("a", { groupPreference: "women_only" });
    const result = run([mismatch, ...men("a", 3)], makeRegions({ a: [] }));
    expect(result.groups).toEqual([expect.objectContaining({ womenOnly: false, memberIds: expect.arrayContaining([mismatch.id]) })]);
    expect(result.warnings).toEqual([expect.objectContaining({ code: "preference_ignored", memberId: mismatch.id })]);
  });
});

describe("randomized inputs", () => {
  // Small deterministic PRNG so failures are reproducible.
  function mulberry32(seed: number) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  it("always places everyone, never breaks women-only, and warns about every other break", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const rand = mulberry32(seed);
      const regionIds = Array.from({ length: 1 + Math.floor(rand() * 6) }, (_, i) => `r${i}`);
      const edges: Record<string, string[]> = {};
      for (const a of regionIds) edges[a] = regionIds.filter((b) => b > a && rand() < 0.4);
      const regions = makeRegions(edges);

      const members = Array.from({ length: Math.floor(rand() * 30) }, () => {
        const region = regionIds[Math.floor(rand() * regionIds.length)]!;
        const female = rand() < 0.35;
        const womenOnly = rand() < (female ? 0.5 : 0.05);
        return makeMember(region, {
          gender: female ? "female" : "male",
          groupPreference: womenOnly ? "women_only" : "any",
        });
      });

      const result = generatePairings(members, regions);
      try {
        expectInvariants(result, members, regions);
        expect(generatePairings([...members].reverse(), regions)).toEqual(result);
      } catch (err) {
        throw new Error(`Failed for seed ${seed}: ${(err as Error).message}`);
      }
    }
  });
});
