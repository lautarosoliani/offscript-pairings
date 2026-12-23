import { describe, expect, it } from 'vitest'
import { formatHandicap, groupAreaLabel, plural, regionName, summarizeHandicaps } from './format'

describe('formatHandicap', () => {
  it.each([
    [12.4, '12.4'],
    [8, '8.0'],
    [0, '0.0'],
    [null, '—'],
  ])('formats %s as %s', (input, expected) => {
    expect(formatHandicap(input)).toBe(expected)
  })
})

describe('summarizeHandicaps', () => {
  it('averages all handicaps when every one is known', () => {
    expect(summarizeHandicaps([{ handicap: 10 }, { handicap: 20 }])).toEqual({ average: 15, known: 2, total: 2 })
  })

  it('leaves unknown handicaps out instead of counting them as 0', () => {
    expect(summarizeHandicaps([{ handicap: 10 }, { handicap: null }, { handicap: 20 }])).toEqual({
      average: 15,
      known: 2,
      total: 3,
    })
  })

  it('has no average when no handicap is known', () => {
    expect(summarizeHandicaps([{ handicap: null }])).toEqual({ average: null, known: 0, total: 1 })
  })
})

describe('regionName', () => {
  it('uses the name when known, and the id otherwise', () => {
    const names = new Map([['boston', 'Boston']])
    expect(regionName(names, 'boston')).toBe('Boston')
    expect(regionName(names, 'cape_cod')).toBe('cape_cod')
  })
})

describe('plural', () => {
  it('adds an s except for one', () => {
    expect(plural(1, 'player')).toBe('1 player')
    expect(plural(0, 'group')).toBe('0 groups')
    expect(plural(22, 'player')).toBe('22 players')
  })
})

describe('groupAreaLabel', () => {
  const names = new Map([
    ['boston', 'Boston'],
    ['north_shore', 'North Shore'],
    ['south_shore', 'South Shore'],
    ['metro_west', 'Metro West'],
    ['worcester', 'Worcester'],
  ])
  const at = (...regions: string[]) => regions.map((region) => ({ region }))

  it('says "<region> area" when everyone shares a region', () => {
    expect(groupAreaLabel(at('boston', 'boston', 'boston'), names)).toBe('Boston area')
  })

  it('lists the most common region first: Dave with two Metro West players', () => {
    expect(groupAreaLabel(at('worcester', 'metro_west', 'metro_west'), names)).toBe('Metro West & Worcester')
  })

  it('lists three regions, ties by name: the women-only group', () => {
    expect(groupAreaLabel(at('north_shore', 'boston', 'boston', 'south_shore'), names)).toBe(
      'Boston, North Shore & South Shore',
    )
  })

  it('falls back to region ids, and to nothing for an empty group', () => {
    expect(groupAreaLabel(at('cape_cod'), names)).toBe('cape_cod area')
    expect(groupAreaLabel([], names)).toBe('')
  })
})
