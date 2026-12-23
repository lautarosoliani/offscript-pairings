/**
 * Splits n people into groups: as many foursomes as possible, the rest threesomes (README, case 1).
 * 1, 2 and 5 can't be made from 3s and 4s; those return the closest split and are handled as conflicts later.
 */
export function groupSizes(n: number): number[] {
  if (!Number.isInteger(n) || n < 0) throw new RangeError(`Invalid group count: ${n}`);
  if (n === 0) return [];
  if (n <= 2) return [n];
  if (n === 5) return [3, 2];
  const threes = (4 - (n % 4)) % 4;
  const fours = (n - 3 * threes) / 4;
  return [...Array<number>(fours).fill(4), ...Array<number>(threes).fill(3)];
}
