import type { RunMember } from '@/api/types'

/** Missing handicaps (README, case 4) show as an em dash, never as 0. */
export function formatHandicap(handicap: number | null): string {
  return handicap === null ? '—' : handicap.toFixed(1)
}

export interface HandicapSummary {
  /** Average of the known handicaps, or null when none are known. */
  average: number | null
  known: number
  total: number
}

/** Averages only the handicaps we know; unknown ones are left out, not counted as 0. */
export function summarizeHandicaps(members: Pick<RunMember, 'handicap'>[]): HandicapSummary {
  const known = members.flatMap((m) => (m.handicap === null ? [] : [m.handicap]))
  const average = known.length === 0 ? null : known.reduce((a, b) => a + b, 0) / known.length
  return { average, known: known.length, total: members.length }
}

export type RegionNames = ReadonlyMap<string, string>

/** Falls back to the id while region names are loading or for an unknown region. */
export function regionName(names: RegionNames, id: string): string {
  return names.get(id) ?? id
}

/** "1 player", "6 players" */
export function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}

/**
 * Where a group's members live, most common region first: "Boston area" when they share one,
 * otherwise "Metro West & Worcester" or "Boston, North Shore & South Shore".
 */
export function groupAreaLabel(members: Pick<RunMember, 'region'>[], names: RegionNames): string {
  const counts = new Map<string, number>()
  for (const m of members) counts.set(m.region, (counts.get(m.region) ?? 0) + 1)
  const regions = [...counts]
    .map(([id, n]) => ({ name: regionName(names, id), n }))
    .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name))
    .map((r) => r.name)

  if (regions.length === 0) return ''
  if (regions.length === 1) return `${regions[0]} area`
  return `${regions.slice(0, -1).join(', ')} & ${regions.at(-1)}`
}
