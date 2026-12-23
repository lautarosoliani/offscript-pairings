export interface PairingGroup {
  /** Members should be in this region or one of its direct neighbors (README, "What near means"). */
  anchorRegion: string;
  womenOnly: boolean;
  memberIds: string[];
}

export type PairingWarningCode =
  | "small_group" // fewer than 3 people (size relaxed)
  | "large_group" // more than 4 people (size relaxed)
  | "outside_region" // a member isn't in the anchor region or a neighbor (region relaxed)
  | "no_match" // a member is alone: nobody they can be grouped with
  | "preference_ignored"; // a women-only preference that can't apply (member isn't female)

export interface PairingWarning {
  code: PairingWarningCode;
  message: string;
  /** Index into PairingResult.groups. */
  groupIndex?: number;
  memberId?: string;
}

export interface PairingResult {
  groups: PairingGroup[];
  warnings: PairingWarning[];
}
