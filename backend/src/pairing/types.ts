export interface PairingGroup {
  /** Every member is in this region or one of its direct neighbors (README, "What near means"). */
  anchorRegion: string;
  womenOnly: boolean;
  memberIds: string[];
}

export interface PairingWarning {
  code: string;
  message: string;
  memberId?: string;
}

export interface PairingResult {
  groups: PairingGroup[];
  warnings: PairingWarning[];
}

/** Thrown when the normal path can't build a valid group. Iteration 4 replaces this with rule relaxation. */
export class PairingConflictError extends Error {
  override name = "PairingConflictError";
}
