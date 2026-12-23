import { describe, expect, it } from 'vitest'
import { jsonResponse, makeRun, mockFetch } from '@/test/utils'
import { ApiError, api } from './client'

describe('api client', () => {
  it('unwraps list responses', async () => {
    const regions = [{ id: 'boston', name: 'Boston', neighbors: ['north_shore'] }]
    const fetch = mockFetch(jsonResponse({ regions }))
    expect(await api.getRegions()).toEqual(regions)
    expect(fetch).toHaveBeenCalledWith('/api/regions', expect.anything())
  })

  it("returns the month's run", async () => {
    const run = makeRun()
    mockFetch(jsonResponse(run))
    expect(await api.getPairings('2027-04')).toEqual(run)
  })

  it("returns null when the month hasn't been generated (404)", async () => {
    mockFetch(jsonResponse({ error: { code: 'not_found', message: 'No pairings' } }, 404))
    expect(await api.getPairings('2027-04')).toBeNull()
  })

  it('generates with a POST', async () => {
    const fetch = mockFetch(jsonResponse(makeRun(), 201))
    await api.generatePairings('2027-04')
    expect(fetch).toHaveBeenCalledWith('/api/pairings/2027-04', expect.objectContaining({ method: 'POST' }))
  })

  it("turns the backend's error JSON into an ApiError", async () => {
    mockFetch(jsonResponse({ error: { code: 'invalid_month', message: 'Month must look like YYYY-MM' } }, 400))
    const err = await api.generatePairings('bad').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err).toMatchObject({ status: 400, code: 'invalid_month', message: 'Month must look like YYYY-MM' })
  })

  it("handles an error response that isn't JSON", async () => {
    mockFetch(new Response('<html>Bad gateway</html>', { status: 502 }))
    await expect(api.getMembers()).rejects.toMatchObject({ status: 502, code: 'unknown' })
  })

  it("reports a network error when the server can't be reached", async () => {
    mockFetch(new TypeError('Failed to fetch'))
    await expect(api.getMembers()).rejects.toMatchObject({ status: 0, code: 'network' })
  })

  it('encodes the month in the URL', async () => {
    const fetch = mockFetch(jsonResponse(makeRun()))
    await api.getPairings('2027/04')
    expect(fetch).toHaveBeenCalledWith('/api/pairings/2027%2F04', expect.anything())
  })
})
