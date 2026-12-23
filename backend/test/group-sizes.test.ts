import { describe, expect, it } from "vitest";
import { groupSizes } from "../src/pairing/group-sizes.js";

describe("groupSizes", () => {
  it.each([
    [0, []],
    [3, [3]],
    [4, [4]],
    [6, [3, 3]],
    [7, [4, 3]],
    [8, [4, 4]],
    [9, [3, 3, 3]],
    [10, [4, 3, 3]],
    [18, [4, 4, 4, 3, 3]],
    [22, [4, 4, 4, 4, 3, 3]],
  ])("splits %i people into %j", (n, expected) => {
    expect(groupSizes(n)).toEqual(expected);
  });

  it("uses as many foursomes as possible and never more than three threesomes", () => {
    for (let n = 6; n <= 100; n++) {
      const sizes = groupSizes(n);
      expect(sizes.reduce((a, b) => a + b, 0)).toBe(n);
      expect(sizes.every((s) => s === 3 || s === 4)).toBe(true);
      expect(sizes.filter((s) => s === 3).length).toBeLessThanOrEqual(3);
    }
  });

  it.each([
    [1, [1]],
    [2, [2]],
    [5, [3, 2]],
  ])("returns the closest split for %i, which 3s and 4s can't make", (n, expected) => {
    expect(groupSizes(n)).toEqual(expected);
  });

  it("rejects negative and fractional counts", () => {
    expect(() => groupSizes(-1)).toThrow(RangeError);
    expect(() => groupSizes(2.5)).toThrow(RangeError);
  });
});
