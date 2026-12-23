import type { GroupPreference, Member, Region } from "../domain/types.js";

export type IssueSeverity = "error" | "warning";

export interface Issue {
  severity: IssueSeverity;
  code: string;
  message: string;
}

export interface ValidatedFixtures {
  month: string;
  regions: Region[];
  members: Member[];
  issues: Issue[];
}

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const PREFERENCES: readonly GroupPreference[] = ["any", "women_only"];

type Json = Record<string, unknown>;

const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);
const isNonEmptyString = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

/**
 * Checks the raw fixture JSON and returns clean, typed data plus every issue found.
 * Errors mean the data can't be seeded. Warnings are fixed or accepted, and reported.
 */
export function validateFixtures(membersJson: unknown, regionsJson: unknown): ValidatedFixtures {
  const issues: Issue[] = [];
  const error = (code: string, message: string) => issues.push({ severity: "error", code, message });
  const warn = (code: string, message: string) => issues.push({ severity: "warning", code, message });

  // --- regions ---
  const rawRegions = isObject(regionsJson) && Array.isArray(regionsJson.regions) ? regionsJson.regions : null;
  if (!rawRegions) error("regions_missing", "regions.json must contain a `regions` array");

  const regionsById = new Map<string, Region>();
  for (const [i, raw] of (rawRegions ?? []).entries()) {
    if (!isObject(raw) || !isNonEmptyString(raw.id) || !isNonEmptyString(raw.name) || !Array.isArray(raw.neighbors)) {
      error("region_invalid", `Region at index ${i} needs a string id, a string name and a neighbors array`);
      continue;
    }
    if (regionsById.has(raw.id)) {
      error("region_duplicate_id", `Region id "${raw.id}" appears more than once`);
      continue;
    }
    const neighbors = raw.neighbors.filter((n): n is string => {
      if (typeof n === "string") return true;
      error("region_invalid", `Region "${raw.id}" has a non-string neighbor`);
      return false;
    });
    regionsById.set(raw.id, { id: raw.id, name: raw.name, neighbors });
  }

  // Neighbor checks: unknown ids, self-references, and one-way links (made symmetric).
  const adjacency = new Map<string, Set<string>>([...regionsById.keys()].map((id) => [id, new Set<string>()]));
  for (const region of regionsById.values()) {
    for (const n of region.neighbors) {
      if (n === region.id) {
        warn("region_self_neighbor", `Region "${region.id}" lists itself as a neighbor; ignored`);
      } else if (!regionsById.has(n)) {
        error("region_unknown_neighbor", `Region "${region.id}" lists unknown neighbor "${n}"`);
      } else {
        adjacency.get(region.id)?.add(n);
      }
    }
  }
  for (const [id, set] of adjacency) {
    for (const n of set) {
      if (!adjacency.get(n)?.has(id)) {
        warn("region_one_way_neighbor", `"${id}" lists "${n}" as a neighbor but not the other way round; treated as two-way`);
        adjacency.get(n)?.add(id);
      }
    }
  }
  const regions = [...regionsById.values()].map((r) => ({
    ...r,
    neighbors: [...(adjacency.get(r.id) ?? [])].sort(),
  }));

  // --- members ---
  let month = "";
  if (!isObject(membersJson)) {
    error("members_missing", "members.json must be an object");
  } else {
    if (isNonEmptyString(membersJson.month) && MONTH_RE.test(membersJson.month)) {
      month = membersJson.month;
    } else {
      error("month_invalid", `members.json month must look like YYYY-MM, got ${JSON.stringify(membersJson.month)}`);
    }
    if (!Array.isArray(membersJson.members)) error("members_missing", "members.json must contain a `members` array");
  }
  const rawMembers = isObject(membersJson) && Array.isArray(membersJson.members) ? membersJson.members : [];

  const members: Member[] = [];
  const seenMemberIds = new Set<string>();
  for (const [i, raw] of rawMembers.entries()) {
    if (!isObject(raw) || !isNonEmptyString(raw.id) || !isNonEmptyString(raw.name)) {
      error("member_invalid", `Member at index ${i} needs a string id and name`);
      continue;
    }
    const label = `Member ${raw.id} (${raw.name})`;
    if (seenMemberIds.has(raw.id)) {
      error("member_duplicate_id", `Member id "${raw.id}" appears more than once`);
      continue;
    }
    seenMemberIds.add(raw.id);

    let ok = true;
    if (!isNonEmptyString(raw.region) || !regionsById.has(raw.region)) {
      error("member_unknown_region", `${label} has unknown region ${JSON.stringify(raw.region)}`);
      ok = false;
    }
    if (!isNonEmptyString(raw.gender)) {
      error("member_invalid", `${label} has no gender`);
      ok = false;
    }
    if (!PREFERENCES.includes(raw.groupPreference as GroupPreference)) {
      error("member_invalid_preference", `${label} has unknown groupPreference ${JSON.stringify(raw.groupPreference)}`);
      ok = false;
    }

    let handicap: number | null = null;
    if (raw.handicap === null || raw.handicap === undefined) {
      warn("member_missing_handicap", `${label} has no handicap; stored as null`);
    } else if (typeof raw.handicap === "number" && Number.isFinite(raw.handicap)) {
      handicap = raw.handicap;
    } else {
      error("member_invalid_handicap", `${label} has a non-numeric handicap ${JSON.stringify(raw.handicap)}`);
      ok = false;
    }

    if (!ok) continue;
    const member: Member = {
      id: raw.id,
      name: raw.name,
      region: raw.region as string,
      handicap,
      gender: raw.gender as string,
      groupPreference: raw.groupPreference as GroupPreference,
    };
    if (member.groupPreference === "women_only" && member.gender !== "female") {
      warn("member_preference_gender_mismatch", `${label} asks for a women-only group but gender is "${member.gender}"`);
    }
    members.push(member);
  }

  return { month, regions, members, issues };
}

export const hasErrors = (issues: Issue[]): boolean => issues.some((i) => i.severity === "error");
