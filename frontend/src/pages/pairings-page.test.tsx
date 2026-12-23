import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { jsonResponse, makeRun, mockApi, regionsFixture, renderWithClient } from '@/test/utils'
import { PairingsPage } from './pairings-page'

const regions = () => jsonResponse({ regions: regionsFixture })

describe('PairingsPage', () => {
  it('shows a loading state while the groups load', () => {
    mockApi({ '/api/regions': regions(), '/api/pairings/2027-04': () => new Promise<Response>(() => {}) })
    renderWithClient(<PairingsPage month="2027-04" />)
    expect(screen.getByRole('status', { name: 'Loading groups' })).toBeInTheDocument()
  })

  it("shows an empty state when the month hasn't been generated", async () => {
    mockApi({
      '/api/regions': regions(),
      '/api/pairings/2027-04': jsonResponse({ error: { code: 'not_found', message: 'none' } }, 404),
    })
    renderWithClient(<PairingsPage month="2027-04" />)
    expect(await screen.findByRole('heading', { name: 'No groups for April 2027 yet' })).toBeInTheDocument()
  })

  it('shows the groups, with region names and a summary line', async () => {
    mockApi({ '/api/regions': regions(), '/api/pairings/2027-04': jsonResponse(makeRun()) })
    renderWithClient(<PairingsPage month="2027-04" />)
    expect(await screen.findByRole('region', { name: 'Group 1' })).toBeInTheDocument()
    expect(screen.getByText(/1 player in 1 group ·/)).toBeInTheDocument()
    await waitFor(() => expect(screen.getAllByText('Boston').length).toBeGreaterThan(0))
  })

  it('still shows the groups, with region ids, if regions fail to load', async () => {
    mockApi({
      '/api/regions': jsonResponse({ error: { code: 'internal', message: 'down' } }, 500),
      '/api/pairings/2027-04': jsonResponse(makeRun()),
    })
    renderWithClient(<PairingsPage month="2027-04" />)
    expect(await screen.findByRole('region', { name: 'Group 1' })).toBeInTheDocument()
    expect(screen.getByText('boston')).toBeInTheDocument()
  })

  it('shows the error and retries on request', async () => {
    let calls = 0
    mockApi({
      '/api/regions': regions(),
      '/api/pairings/2027-04': () =>
        ++calls === 1 ? new TypeError('Failed to fetch') : jsonResponse(makeRun()),
    })
    renderWithClient(<PairingsPage month="2027-04" />)

    expect(await screen.findByText("Couldn't load the groups for April 2027")).toBeInTheDocument()
    expect(screen.getByText(/Is the backend running/)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('region', { name: 'Group 1' })).toBeInTheDocument()
  })
})
