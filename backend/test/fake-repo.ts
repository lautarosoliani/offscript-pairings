import type { Repository } from "../src/repository.js";

/** A repository whose methods all throw unless overridden; for tests that don't need a database. */
export function fakeRepo(overrides: Partial<Repository> = {}): Repository {
  const fail = async (): Promise<never> => {
    throw new Error("not implemented in fake");
  };
  return {
    listRegions: fail,
    listMembers: fail,
    saveRun: fail,
    getLiveRun: fail,
    listRuns: fail,
    ...overrides,
  };
}
