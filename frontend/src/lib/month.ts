const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/

/** The fixtures' month: what the app opens on when the URL doesn't say. */
export const DEFAULT_MONTH = '2027-04'

export const isMonth = (value: string | null | undefined): value is string => !!value && MONTH_RE.test(value)

/** "2027-04" → "April 2027" */
export function formatMonth(month: string): string {
  const [year, m] = month.split('-').map(Number) as [number, number]
  return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, m - 1, 1)),
  )
}

/** Moves a "YYYY-MM" month forward or back, crossing years. */
export function shiftMonth(month: string, delta: number): string {
  const [year, m] = month.split('-').map(Number) as [number, number]
  const total = year * 12 + (m - 1) + delta
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`
}
