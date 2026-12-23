import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { jsonResponse, makeRun, mockApi, regionsFixture, renderWithClient } from '@/test/utils'
import App from './App'

const notFound = () => jsonResponse({ error: { code: 'not_found', message: 'none' } }, 404)

describe('App', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/')
  })

  it('opens on April 2027 by default', async () => {
    mockApi({ '/api/regions': jsonResponse({ regions: regionsFixture }), '/api/pairings/2027-04': jsonResponse(makeRun()) })
    renderWithClient(<App />)
    expect(screen.getByRole('heading', { name: 'Offscript pairings' })).toBeInTheDocument()
    expect(screen.getByText('April 2027')).toBeInTheDocument()
    expect(await screen.findByRole('region', { name: 'Group 1' })).toBeInTheDocument()
  })

  it('opens on the month in the URL', async () => {
    window.history.replaceState(null, '', '/?month=2027-06')
    mockApi({ '/api/regions': jsonResponse({ regions: regionsFixture }), '/api/pairings/2027-06': notFound() })
    renderWithClient(<App />)
    expect(screen.getByText('June 2027')).toBeInTheDocument()
    expect(await screen.findByText('No groups for June 2027 yet')).toBeInTheDocument()
  })

  it('ignores a malformed month in the URL', () => {
    window.history.replaceState(null, '', '/?month=2027-13')
    mockApi({ '/api/regions': jsonResponse({ regions: regionsFixture }), '/api/pairings/2027-04': notFound() })
    renderWithClient(<App />)
    expect(screen.getByText('April 2027')).toBeInTheDocument()
  })

  it("moves between months, loads each month's groups and keeps the URL in step", async () => {
    const fetch = mockApi({
      '/api/regions': jsonResponse({ regions: regionsFixture }),
      '/api/pairings/2027-04': jsonResponse(makeRun()),
      '/api/pairings/2027-05': notFound(),
      '/api/pairings/2027-03': notFound(),
    })
    renderWithClient(<App />)
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Next month' }))
    expect(screen.getByText('May 2027')).toBeInTheDocument()
    expect(await screen.findByText('No groups for May 2027 yet')).toBeInTheDocument()
    expect(window.location.search).toBe('?month=2027-05')

    await user.click(screen.getByRole('button', { name: 'Previous month' }))
    await user.click(screen.getByRole('button', { name: 'Previous month' }))
    expect(window.location.search).toBe('?month=2027-03')
    expect(fetch).toHaveBeenCalledWith('/api/pairings/2027-03', expect.anything())
  })

  it('switches tabs, keeps the month picker on both, and keeps the tab in the URL', async () => {
    mockApi({
      '/api/regions': jsonResponse({ regions: regionsFixture }),
      '/api/pairings/2027-04': jsonResponse(makeRun()),
      '/api/members': jsonResponse({ members: [] }),
    })
    renderWithClient(<App />)
    const user = userEvent.setup()

    await user.click(screen.getByRole('tab', { name: 'Members' }))
    expect(await screen.findByText('Showing 0 of 0 members')).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Month' })).toBeInTheDocument()
    expect(new URLSearchParams(window.location.search).get('tab')).toBe('members')

    await user.click(screen.getByRole('tab', { name: 'Foursomes' }))
    expect(await screen.findByRole('region', { name: 'Group 1' })).toBeInTheDocument()
    expect(new URLSearchParams(window.location.search).get('tab')).toBe('foursomes')
  })

  it('opens on the tab in the URL, and ignores an unknown one', () => {
    mockApi({
      '/api/regions': jsonResponse({ regions: regionsFixture }),
      '/api/pairings/2027-04': jsonResponse(makeRun()),
      '/api/members': jsonResponse({ members: [] }),
    })
    window.history.replaceState(null, '', '/?tab=members')
    const { unmount } = renderWithClient(<App />)
    expect(screen.getByRole('tab', { name: 'Members' })).toHaveAttribute('aria-selected', 'true')
    unmount()

    window.history.replaceState(null, '', '/?tab=settings')
    renderWithClient(<App />)
    expect(screen.getByRole('tab', { name: 'Foursomes' })).toHaveAttribute('aria-selected', 'true')
  })
})
