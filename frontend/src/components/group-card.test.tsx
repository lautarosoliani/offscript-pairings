import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { RunGroup, RunMember } from '@/api/types'
import { renderWithClient as render } from '@/test/utils'
import { GroupCard } from './group-card'

const regionNames = new Map([
  ['north_shore', 'North Shore'],
  ['boston', 'Boston'],
])

const member = (id: string, name: string, handicap: number | null, region = 'north_shore'): RunMember => ({
  id,
  name,
  region,
  handicap,
  gender: 'male',
  groupPreference: 'any',
})

const group = (overrides: Partial<RunGroup> = {}): RunGroup => ({
  position: 4,
  anchorRegion: { id: 'north_shore', name: 'North Shore' },
  womenOnly: false,
  members: [
    member('m_006', 'Kevin Tran', 14.2),
    member('m_008', 'Matt Doherty', 9.8),
    member('m_009', 'Jake Lombardi', null),
    member('m_010', 'Ryan Murphy', 20.3),
  ],
  ...overrides,
})

describe('GroupCard', () => {
  it('shows the group number, area and player count', () => {
    render(<GroupCard group={group()} regionNames={regionNames} />)
    const card = screen.getByRole('region', { name: 'Group 4' })
    expect(within(card).getByText('North Shore area')).toBeInTheDocument()
    expect(within(card).getByLabelText('4 players')).toBeInTheDocument()
  })

  it("lists each member with their region name and handicap, showing — for Jake's missing one", () => {
    render(<GroupCard group={group()} regionNames={regionNames} />)
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(4)
    expect(within(items[0]!).getByText('Kevin Tran')).toBeInTheDocument()
    expect(within(items[0]!).getByText('North Shore')).toBeInTheDocument()
    expect(within(items[0]!).getByText('14.2')).toBeInTheDocument()
    expect(within(items[2]!).getByLabelText('Handicap unknown')).toHaveTextContent('—')
  })

  it('averages only the known handicaps and says how many are known', () => {
    render(<GroupCard group={group()} regionNames={regionNames} />)
    // (14.2 + 9.8 + 20.3) / 3 = 14.77
    expect(screen.getByText(/14\.8/)).toHaveTextContent('14.8 (3 of 4 known)')
  })

  it("doesn't mention known counts when every handicap is known", () => {
    const g = group({ members: [member('a', 'A', 10), member('b', 'B', 12)] })
    render(<GroupCard group={g} regionNames={regionNames} />)
    expect(screen.getByText('11.0')).toBeInTheDocument()
    expect(screen.queryByText(/known/)).not.toBeInTheDocument()
  })

  it('shows the women-only badge only for women-only groups', () => {
    const { rerender } = render(<GroupCard group={group()} regionNames={regionNames} />)
    expect(screen.queryByText('Women only')).not.toBeInTheDocument()
    rerender(<GroupCard group={group({ womenOnly: true })} regionNames={regionNames} />)
    expect(screen.getByText('Women only')).toBeInTheDocument()
  })

  it('falls back to the region id when its name is unknown', () => {
    const g = group({ members: [member('a', 'Cody Island', 9, 'cape_cod')] })
    render(<GroupCard group={g} regionNames={regionNames} />)
    expect(screen.getByText('cape_cod')).toBeInTheDocument()
  })

  it('names every region in a mixed group, keeping the anchor as a hint', () => {
    const names = new Map([...regionNames, ['metro_west', 'Metro West'], ['worcester', 'Worcester']])
    const g = group({
      anchorRegion: { id: 'worcester', name: 'Worcester' },
      members: [member('m_016', 'Brian Costa', 10.4, 'metro_west'), member('m_021', 'Dave Pelletier', 6.6, 'worcester'), member('m_017', 'Jess Moreno', 19.2, 'metro_west')],
    })
    render(<GroupCard group={g} regionNames={names} />)
    const area = screen.getByText('Metro West & Worcester')
    expect(area).toHaveAttribute('title', 'Grouped around Worcester')
  })
})
