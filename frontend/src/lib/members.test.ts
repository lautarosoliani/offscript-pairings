import { describe, expect, it } from 'vitest'
import type { Member } from '@/api/types'
import { ALL_MEMBERS, filterMembers, genderLabel, preferenceLabel } from './members'

const m = (id: string, name: string, region: string, groupPreference: Member['groupPreference'] = 'any'): Member => ({
  id, name, region, handicap: 10, gender: 'female', groupPreference,
})
const members = [m('1', 'Zoe', 'boston', 'women_only'), m('2', 'Amy', 'boston'), m('3', 'Kim', 'north_shore', 'women_only')]
const names = (list: Member[]) => list.map((x) => x.name)

describe('filterMembers', () => {
  it('returns everyone, sorted by name, with no filters', () => {
    expect(names(filterMembers(members, ALL_MEMBERS))).toEqual(['Amy', 'Kim', 'Zoe'])
  })

  it('filters by region', () => {
    expect(names(filterMembers(members, { region: 'boston', preference: 'all' }))).toEqual(['Amy', 'Zoe'])
  })

  it('filters by preference', () => {
    expect(names(filterMembers(members, { region: 'all', preference: 'women_only' }))).toEqual(['Kim', 'Zoe'])
  })

  it('combines filters', () => {
    expect(names(filterMembers(members, { region: 'boston', preference: 'women_only' }))).toEqual(['Zoe'])
    expect(filterMembers(members, { region: 'worcester', preference: 'all' })).toEqual([])
  })

  it("doesn't change the input", () => {
    const input = [...members]
    filterMembers(input, ALL_MEMBERS)
    expect(input).toEqual(members)
  })
})

describe('labels', () => {
  it('labels preferences and genders for people', () => {
    expect(preferenceLabel('women_only')).toBe('Women only')
    expect(preferenceLabel('any')).toBe('Any')
    expect(genderLabel('female')).toBe('Female')
    expect(genderLabel('')).toBe('—')
  })
})
