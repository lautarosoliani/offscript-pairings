import { describe, expect, it } from 'vitest'
import type { RunGroup, RunWarning } from '@/api/types'
import { groupPositionOf, warningsForGroup, warningsForMember } from './warnings'

const group = (position: number, memberIds: string[]): RunGroup => ({
  position,
  anchorRegion: { id: 'a', name: 'A' },
  womenOnly: false,
  members: memberIds.map((id) => ({ id, name: id, region: 'a', handicap: null, gender: 'male', groupPreference: 'any' })),
})
const warning = (overrides: Partial<RunWarning>): RunWarning => ({
  code: 'small_group',
  message: 'msg',
  groupPosition: null,
  memberId: null,
  ...overrides,
})

const groups = [group(1, ['m1', 'm2']), group(2, ['m3', 'm4', 'm5'])]
const small = warning({ code: 'small_group', groupPosition: 1 })
const outside = warning({ code: 'outside_region', groupPosition: 2, memberId: 'm5' })
const ignored = warning({ code: 'preference_ignored', memberId: 'm2' })
const all = [small, outside, ignored]

describe('warning helpers', () => {
  it("collects a group's own warnings and its members' warnings", () => {
    expect(warningsForGroup(all, groups[0]!)).toEqual([small, ignored])
    expect(warningsForGroup(all, groups[1]!)).toEqual([outside])
  })

  it("collects a member's warnings", () => {
    expect(warningsForMember(all, 'm5')).toEqual([outside])
    expect(warningsForMember(all, 'm1')).toEqual([])
  })

  it('finds the group a warning points to, via its member when it has no group', () => {
    expect(groupPositionOf(outside, groups)).toBe(2)
    expect(groupPositionOf(ignored, groups)).toBe(1)
    expect(groupPositionOf(warning({ memberId: 'gone' }), groups)).toBeNull()
  })
})
