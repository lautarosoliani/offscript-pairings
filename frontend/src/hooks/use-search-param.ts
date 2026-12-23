import { useCallback, useState } from 'react'

/** A string kept in the URL's query (?key=value), so reloads and shared links keep it. Invalid values fall back. */
export function useSearchParam<T extends string>(
  key: string,
  fallback: T,
  isValid: (value: string | null) => value is T,
): [T, (value: T) => void] {
  const [value, setValueState] = useState<T>(() => {
    const fromUrl = new URLSearchParams(window.location.search).get(key)
    return isValid(fromUrl) ? fromUrl : fallback
  })

  const setValue = useCallback(
    (next: T) => {
      const url = new URL(window.location.href)
      url.searchParams.set(key, next)
      window.history.replaceState(null, '', url)
      setValueState(next)
    },
    [key],
  )

  return [value, setValue]
}
