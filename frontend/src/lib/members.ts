import type { GroupPreference, Member } from '@/api/types'

export type PreferenceFilter = 'all' | GroupPreference

export interface MemberFilters {
  region: string // 'all' or a region id
  preference: PreferenceFilter
}

export const ALL_MEMBERS: MemberFilters = { region: 'all', preference: 'all' }

export function filterMembers(members: Member[], { region, preference }: MemberFilters): Member[] {
  return members
    .filter((m) => (region === 'all' || m.region === region) && (preference === 'all' || m.groupPreference === preference))
    .sort((a, b) => a.name.localeCompare(b.name))
}

export const preferenceLabel = (p: GroupPreference): string => (p === 'women_only' ? 'Women only' : 'Any')

export const genderLabel = (g: string): string => (g ? g[0]!.toUpperCase() + g.slice(1) : '—')
