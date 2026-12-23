import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createTestQueryClient, jsonResponse, makeRun, mockFetch, wrapperFor } from '@/test/utils'
import { queryKeys, useGeneratePairings, usePairings } from './hooks'

describe('usePairings', () => {
  it("resolves to null for a month that hasn't been generated", async () => {
    mockFetch(jsonResponse({ error: { code: 'not_found', message: 'none' } }, 404))
    const { result } = renderHook(() => usePairings('2027-04'), { wrapper: wrapperFor(createTestQueryClient()) })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toBeNull()
  })
})

describe('useGeneratePairings', () => {
  it("puts the new run in the month's cache and marks the history stale", async () => {
    const client = createTestQueryClient()
    client.setQueryData(queryKeys.history('2027-04'), [])
    const run = makeRun({ id: 'run_new' })
    mockFetch(jsonResponse(run, 201))

    const { result } = renderHook(() => useGeneratePairings('2027-04'), { wrapper: wrapperFor(client) })
    await act(() => result.current.mutateAsync())

    expect(client.getQueryData(queryKeys.pairings('2027-04'))).toEqual(run)
    expect(client.getQueryState(queryKeys.history('2027-04'))?.isInvalidated).toBe(true)
  })
})
