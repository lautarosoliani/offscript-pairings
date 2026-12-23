export type GroupPreference = "any" | "women_only";

export interface Region {
  id: string;
  name: string;
  /** Always symmetric after validation: if A lists B, B lists A. */
  neighbors: string[];
}

export interface Member {
  id: string;
  name: string;
  region: string;
  /** null when unknown (README, case 4). */
  handicap: number | null;
  gender: string;
  groupPreference: GroupPreference;
}
