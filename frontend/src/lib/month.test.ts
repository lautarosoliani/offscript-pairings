import { describe, expect, it } from 'vitest'
import { formatMonth, isMonth, shiftMonth } from './month'

describe('month helpers', () => {
  it('formats a month for people', () => {
    expect(formatMonth('2027-04')).toBe('April 2027')
    expect(formatMonth('2027-12')).toBe('December 2027')
  })

  it.each([
    ['2027-04', 1, '2027-05'],
    ['2027-04', -1, '2027-03'],
    ['2027-12', 1, '2028-01'],
    ['2027-01', -1, '2026-12'],
    ['2027-04', 0, '2027-04'],
    ['2027-04', 24, '2029-04'],
  ])('shifts %s by %i to %s', (month, delta, expected) => {
    expect(shiftMonth(month, delta)).toBe(expected)
  })

  it.each([
    ['2027-04', true],
    ['2027-13', false],
    ['2027-4', false],
    ['april', false],
    [null, false],
  ])('recognizes %s as a month: %s', (value, expected) => {
    expect(isMonth(value)).toBe(expected)
  })
})
