import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { PairingRun } from '@/api/types'
import { PairingsPage } from '@/pages/pairings-page'
import { jsonResponse, makeRun, mockApi, regionsFixture, renderWithClient } from '@/test/utils'

const member = (id: string, name: string, region = 'boston') => ({
  id, name, region, handicap: 10, gender: 'male', groupPreference: 'any' as const,
})

const runWithWarnings: PairingRun = makeRun({
  groups: [
    {
      position: 1,
      anchorRegion: { id: 'boston', name: 'Boston' },
      womenOnly: false,
      members: [member('m_001', 'Mike Sullivan'), member('m_002', 'Danny Reyes'), member('m_100', 'Cody Island', 'cape_cod')],
    },
    {
      position: 2,
      anchorRegion: { id: 'north_shore', name: 'North Shore' },
      womenOnly: false,
      members: [member('m_006', 'Kevin Tran', 'north_shore'), member('m_008', 'Matt Doherty', 'north_shore')],
    },
  ],
  warnings: [
    {
      code: 'outside_region',
      message: 'Cody Island (cape_cod) was placed in Group 1, anchored on boston, outside their area',
      groupPosition: 1,
      memberId: 'm_100',
    },
    { code: 'small_group', message: 'Group 2 has only 2 people', groupPosition: 2, memberId: null },
  ],
})

function renderRun(run: PairingRun) {
  mockApi({ '/api/regions': jsonResponse({ regions: regionsFixture }), '/api/pairings/2027-04': jsonResponse(run) })
  renderWithClient(<PairingsPage month="2027-04" />)
}

describe('warnings', () => {
  it('shows no banner or markers when every rule was met', async () => {
    renderRun(makeRun())
    await screen.findByRole('region', { name: 'Group 1' })
    expect(screen.queryByText(/relaxed/)).not.toBeInTheDocument()
    expect(screen.queryByText(/warning/)).not.toBeInTheDocument()
  })

  it('lists every warning in a banner, with a link to its group', async () => {
    renderRun(runWithWarnings)
    const banner = (await screen.findByText('2 rules relaxed so everyone gets placed')).closest('[role="alert"]')!
    const items = within(banner as HTMLElement).getAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(items[0]).toHaveTextContent('Outside their area')
    expect(within(items[0]!).getByRole('link', { name: 'Go to group 1' })).toHaveAttribute('href', '#group-1')
    expect(items[1]).toHaveTextContent('Small groupGroup 2 has only 2 people')
  })

  it('marks the affected groups', async () => {
    renderRun(runWithWarnings)
    const group1 = await screen.findByRole('region', { name: 'Group 1' })
    const group2 = screen.getByRole('region', { name: 'Group 2' })
    expect(within(group1).getByText('1 warning')).toBeInTheDocument()
    expect(within(group2).getByText('1 warning')).toBeInTheDocument()
    expect(group1).toHaveAttribute('id', 'group-1')
  })

  it('marks the affected member, with the reason for screen readers', async () => {
    renderRun(runWithWarnings)
    const group1 = await screen.findByRole('region', { name: 'Group 1' })
    const marker = within(group1).getByRole('img', { name: /Outside their area: Cody Island/ })
    expect(marker.closest('li')).toHaveTextContent('Cody Island')
    expect(within(group1).getAllByRole('img')).toHaveLength(1)
  })
})
