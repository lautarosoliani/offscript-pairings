import type { PairingWarningCode, RunGroup, RunWarning } from '@/api/types'

const LABELS: Record<PairingWarningCode, string> = {
  small_group: 'Small group',
  large_group: 'Large group',
  outside_region: 'Outside their area',
  no_match: 'No match',
  preference_ignored: 'Preference not applied',
}

export const warningLabel = (code: PairingWarningCode): string => LABELS[code]

/**
 * Warnings that concern a group: those raised on it, plus member-level warnings for anyone in it
 * (preference_ignored has no group, but its member is in one).
 */
export function warningsForGroup(warnings: RunWarning[], group: RunGroup): RunWarning[] {
  const memberIds = new Set(group.members.map((m) => m.id))
  return warnings.filter(
    (w) => w.groupPosition === group.position || (w.memberId !== null && memberIds.has(w.memberId)),
  )
}

export const warningsForMember = (warnings: RunWarning[], memberId: string): RunWarning[] =>
  warnings.filter((w) => w.memberId === memberId)

/** Where a warning points to in the page, if anywhere. */
export function groupPositionOf(warning: RunWarning, groups: RunGroup[]): number | null {
  if (warning.groupPosition !== null) return warning.groupPosition
  if (warning.memberId === null) return null
  return groups.find((g) => g.members.some((m) => m.id === warning.memberId))?.position ?? null
}
