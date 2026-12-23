import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Member } from '@/api/types'
import { jsonResponse, mockApi, renderWithClient } from '@/test/utils'
import { MembersPage } from './members-page'

const regions = [
  { id: 'boston', name: 'Boston', neighbors: ['north_shore'] },
  { id: 'north_shore', name: 'North Shore', neighbors: ['boston'] },
]
const members: Member[] = [
  { id: 'm_004', name: 'Priya Shah', region: 'boston', handicap: 22, gender: 'female', groupPreference: 'women_only' },
  { id: 'm_001', name: 'Mike Sullivan', region: 'boston', handicap: 12.4, gender: 'male', groupPreference: 'any' },
  { id: 'm_009', name: 'Jake Lombardi', region: 'north_shore', handicap: null, gender: 'male', groupPreference: 'any' },
  { id: 'm_007', name: 'Sarah Kelleher', region: 'north_shore', handicap: 16.5, gender: 'female', groupPreference: 'women_only' },
]

function renderPage(overrides: Parameters<typeof mockApi>[0] = {}) {
  mockApi({
    '/api/regions': jsonResponse({ regions }),
    '/api/members': jsonResponse({ members }),
    ...overrides,
  })
  renderWithClient(<MembersPage />)
}

const bodyRows = () => within(screen.getAllByRole('rowgroup')[1]!).getAllByRole('row')
const rowNames = () => bodyRows().map((r) => within(r).getAllByRole('cell')[0]!.textContent)

describe('MembersPage', () => {
  it('shows a loading state', () => {
    renderPage({ '/api/members': () => new Promise<Response>(() => {}) })
    expect(screen.getByRole('status', { name: 'Loading members' })).toBeInTheDocument()
  })

  it('lists every member sorted by name, with region names and — for a missing handicap', async () => {
    renderPage()
    expect(await screen.findByText('Showing 4 of 4 members')).toBeInTheDocument()
    expect(rowNames()).toEqual(['Jake Lombardi', 'Mike Sullivan', 'Priya Shah', 'Sarah Kelleher'])

    const jake = within(bodyRows()[0]!).getAllByRole('cell').map((c) => c.textContent)
    expect(jake).toEqual(['Jake Lombardi', 'North Shore', '—', 'Male', 'Any'])
    const priya = within(bodyRows()[2]!).getAllByRole('cell').map((c) => c.textContent)
    expect(priya).toEqual(['Priya Shah', 'Boston', '22.0', 'Female', 'Women only'])
  })

  it('filters by region and preference, and clears the filters', async () => {
    renderPage()
    const user = userEvent.setup()
    await screen.findByText('Showing 4 of 4 members')

    await user.selectOptions(screen.getByLabelText('Region'), 'Boston')
    expect(rowNames()).toEqual(['Mike Sullivan', 'Priya Shah'])

    await user.selectOptions(screen.getByLabelText('Group preference'), 'Women only')
    expect(rowNames()).toEqual(['Priya Shah'])
    expect(screen.getByText('Showing 1 of 4 members')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(rowNames()).toHaveLength(4)
    expect(screen.getByLabelText('Region')).toHaveValue('all')
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument()
  })

  it('says so when no member matches', async () => {
    renderPage({
      '/api/regions': jsonResponse({ regions: [...regions, { id: 'worcester', name: 'Worcester', neighbors: [] }] }),
    })
    const user = userEvent.setup()
    await screen.findByText('Showing 4 of 4 members')

    await user.selectOptions(screen.getByLabelText('Region'), 'Worcester')
    expect(screen.getByText('No members match these filters')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('shows the error and retries on request', async () => {
    let calls = 0
    renderPage({
      '/api/members': () => (++calls === 1 ? jsonResponse({ error: { code: 'internal', message: 'Something went wrong' } }, 500) : jsonResponse({ members })),
    })
    expect(await screen.findByText("Couldn't load the members")).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Showing 4 of 4 members')).toBeInTheDocument()
  })
})
