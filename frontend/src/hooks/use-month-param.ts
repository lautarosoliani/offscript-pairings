import { DEFAULT_MONTH, isMonth } from '@/lib/month'
import { useSearchParam } from './use-search-param'

/** The selected month, kept in the URL as ?month=YYYY-MM. */
export function useMonthParam(): [string, (month: string) => void] {
  return useSearchParam('month', DEFAULT_MONTH, isMonth)
}
