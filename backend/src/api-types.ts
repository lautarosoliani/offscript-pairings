/**
 * Shapes of the API's JSON responses, shared with the frontend.
 * Types only: the frontend imports this file with `import type`, so nothing here runs or gets bundled.
 */
import type { GroupPreference, Member, Region } from "./domain/types.js";
import type { PairingWarningCode } from "./pairing/types.js";

export type { GroupPreference, Member, Region, PairingWarningCode };

export interface RunMember {
  id: string;
  name: string;
  region: string;
  handicap: number | null;
  gender: string;
  groupPreference: GroupPreference;
}

export interface RunGroup {
  /** 1-based, in the order the groups were generated. */
  position: number;
  anchorRegion: { id: string; name: string };
  womenOnly: boolean;
  members: RunMember[];
}

export interface RunWarning {
  code: PairingWarningCode;
  message: string;
  groupPosition: number | null;
  memberId: string | null;
}

export interface PairingRun {
  id: string;
  month: string;
  createdAt: string;
  groups: RunGroup[];
  warnings: RunWarning[];
}

export interface RunSummary {
  id: string;
  month: string;
  createdAt: string;
  deletedAt: string | null;
  groupCount: number;
}

export interface RegionsResponse {
  regions: Region[];
}

export interface MembersResponse {
  members: Member[];
}

export interface HistoryResponse {
  runs: RunSummary[];
}

export type ApiErrorCode = "invalid_month" | "not_found" | "internal";

export interface ApiErrorBody {
  error: { code: ApiErrorCode; message: string };
}
