import { describe, expect, it } from "vitest";
import { loadFixtures } from "../src/seed/fixtures.js";
import { hasErrors, validateFixtures } from "../src/seed/validate.js";

const region = (id: string, neighbors: string[] = []) => ({ id, name: id, neighbors });
const member = (overrides: Record<string, unknown> = {}) => ({
  id: "m_1",
  name: "Test Member",
  region: "a",
  handicap: 10,
  gender: "male",
  groupPreference: "any",
  ...overrides,
});
const validate = (members: unknown[], regions = [region("a")], month: unknown = "2027-04") =>
  validateFixtures({ month, members }, { regions });
const codes = (r: ReturnType<typeof validate>) => r.issues.map((i) => `${i.severity}:${i.code}`);

describe("validateFixtures on the real fixtures", () => {
  it("loads 22 members and 5 regions with no errors", async () => {
    const result = await loadFixtures();
    expect(hasErrors(result.issues)).toBe(false);
    expect(result.month).toBe("2027-04");
    expect(result.members).toHaveLength(22);
    expect(result.regions).toHaveLength(5);
  });

  it("only flags Jake's missing handicap", async () => {
    const result = await loadFixtures();
    expect(result.issues).toEqual([
      expect.objectContaining({ severity: "warning", code: "member_missing_handicap" }),
    ]);
    expect(result.issues[0]?.message).toContain("m_009");
    expect(result.members.find((m) => m.id === "m_009")?.handicap).toBeNull();
  });

  it("has symmetric neighbors", async () => {
    const { regions } = await loadFixtures();
    const byId = new Map(regions.map((r) => [r.id, r]));
    for (const r of regions) {
      for (const n of r.neighbors) expect(byId.get(n)?.neighbors).toContain(r.id);
    }
  });
});

describe("validateFixtures on bad data", () => {
  it("makes one-way neighbors two-way, with a warning", () => {
    const result = validate([], [region("a", ["b"]), region("b")]);
    expect(codes(result)).toEqual(["warning:region_one_way_neighbor"]);
    expect(result.regions.find((r) => r.id === "b")?.neighbors).toEqual(["a"]);
  });

  it("ignores a region listed as its own neighbor, with a warning", () => {
    const result = validate([], [region("a", ["a"])]);
    expect(codes(result)).toEqual(["warning:region_self_neighbor"]);
    expect(result.regions[0]?.neighbors).toEqual([]);
  });

  it("rejects an unknown neighbor", () => {
    expect(codes(validate([], [region("a", ["nowhere"])]))).toEqual(["error:region_unknown_neighbor"]);
  });

  it("rejects duplicate region ids", () => {
    expect(codes(validate([], [region("a"), region("a")]))).toEqual(["error:region_duplicate_id"]);
  });

  it("rejects a member in an unknown region", () => {
    const result = validate([member({ region: "atlantis" })]);
    expect(codes(result)).toEqual(["error:member_unknown_region"]);
    expect(result.members).toEqual([]);
  });

  it("rejects duplicate member ids", () => {
    expect(codes(validate([member(), member({ name: "Someone Else" })]))).toEqual(["error:member_duplicate_id"]);
  });

  it("rejects an unknown group preference", () => {
    expect(codes(validate([member({ groupPreference: "men_only" })]))).toEqual([
      "error:member_invalid_preference",
    ]);
  });

  it("rejects a non-numeric handicap", () => {
    expect(codes(validate([member({ handicap: "scratch" })]))).toEqual(["error:member_invalid_handicap"]);
  });

  it("accepts a missing handicap as null, with a warning", () => {
    const result = validate([member({ handicap: null })]);
    expect(codes(result)).toEqual(["warning:member_missing_handicap"]);
    expect(result.members[0]?.handicap).toBeNull();
  });

  it("warns when a women-only member isn't female", () => {
    expect(codes(validate([member({ groupPreference: "women_only" })]))).toEqual([
      "warning:member_preference_gender_mismatch",
    ]);
  });

  it("rejects a malformed month", () => {
    expect(codes(validate([], [region("a")], "April"))).toEqual(["error:month_invalid"]);
  });

  it("rejects input with the wrong shape", () => {
    const result = validateFixtures(null, {});
    expect(hasErrors(result.issues)).toBe(true);
    expect(result.members).toEqual([]);
    expect(result.regions).toEqual([]);
  });
});
