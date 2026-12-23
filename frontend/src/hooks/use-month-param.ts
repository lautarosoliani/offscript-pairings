import { useCallback, useState } from 'react'
import { DEFAULT_MONTH, isMonth } from '@/lib/month'

/** The selected month, kept in the URL as ?month=YYYY-MM so reloads and shared links keep it. */
export function useMonthParam(): [string, (month: string) => void] {
  const [month, setMonthState] = useState(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('month')
    return isMonth(fromUrl) ? fromUrl : DEFAULT_MONTH
  })

  const setMonth = useCallback((next: string) => {
    const url = new URL(window.location.href)
    url.searchParams.set('month', next)
    window.history.replaceState(null, '', url)
    setMonthState(next)
  }, [])

  return [month, setMonth]
}
