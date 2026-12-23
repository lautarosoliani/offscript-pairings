import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { PairingsPage } from '@/pages/pairings-page'
import { jsonResponse, makeRun, mockApi, regionsFixture, renderWithClient } from '@/test/utils'

const regions = () => jsonResponse({ regions: regionsFixture })
const notFound = () => jsonResponse({ error: { code: 'not_found', message: 'none' } }, 404)
const posts = (fetch: ReturnType<typeof mockApi>) => fetch.mock.calls.filter(([, init]) => init?.method === 'POST')

describe('Generate groups', () => {
  it("generates straight away for a month that hasn't been generated, and shows the result", async () => {
    const fetch = mockApi({
      '/api/regions': regions(),
      'GET /api/pairings/2027-04': notFound(),
      'POST /api/pairings/2027-04': jsonResponse(makeRun(), 201),
    })
    renderWithClient(<PairingsPage month="2027-04" />)

    await userEvent.click(await screen.findByRole('button', { name: 'Generate groups' }))

    expect(await screen.findByRole('region', { name: 'Group 1' })).toBeInTheDocument()
    expect(posts(fetch)).toHaveLength(1)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('asks before replacing existing groups, and does nothing on cancel', async () => {
    const fetch = mockApi({ '/api/regions': regions(), 'GET /api/pairings/2027-04': jsonResponse(makeRun()) })
    renderWithClient(<PairingsPage month="2027-04" />)
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Regenerate' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Replace the groups for April 2027?' })
    expect(dialog).toHaveTextContent(/kept in the history/)

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(posts(fetch)).toHaveLength(0)
  })

  it('replaces the groups once confirmed', async () => {
    const newRun = makeRun({
      id: 'run_2',
      groups: [
        {
          position: 1,
          anchorRegion: { id: 'north_shore', name: 'North Shore' },
          womenOnly: false,
          members: [
            { id: 'm_006', name: 'Kevin Tran', region: 'north_shore', handicap: 14.2, gender: 'male', groupPreference: 'any' },
          ],
        },
      ],
    })
    const fetch = mockApi({
      '/api/regions': regions(),
      'GET /api/pairings/2027-04': jsonResponse(makeRun()),
      'POST /api/pairings/2027-04': jsonResponse(newRun, 201),
    })
    renderWithClient(<PairingsPage month="2027-04" />)
    const user = userEvent.setup()

    expect(await screen.findByText('Mike Sullivan')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Regenerate' }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Regenerate' }))

    expect(await screen.findByText('Kevin Tran')).toBeInTheDocument()
    expect(screen.queryByText('Mike Sullivan')).not.toBeInTheDocument()
    expect(posts(fetch)).toHaveLength(1)
  })

  it('disables the button while generating', async () => {
    let release: (r: Response) => void = () => {}
    mockApi({
      '/api/regions': regions(),
      'GET /api/pairings/2027-04': notFound(),
      'POST /api/pairings/2027-04': () => new Promise<Response>((resolve) => (release = resolve)),
    })
    renderWithClient(<PairingsPage month="2027-04" />)

    await userEvent.click(await screen.findByRole('button', { name: 'Generate groups' }))
    expect(await screen.findByRole('button', { name: 'Generating…' })).toBeDisabled()

    release(jsonResponse(makeRun(), 201))
    expect(await screen.findByRole('region', { name: 'Group 1' })).toBeInTheDocument()
  })

  it('shows why generating failed', async () => {
    mockApi({
      '/api/regions': regions(),
      'GET /api/pairings/2027-04': notFound(),
      'POST /api/pairings/2027-04': jsonResponse({ error: { code: 'internal', message: 'Something went wrong' } }, 500),
    })
    renderWithClient(<PairingsPage month="2027-04" />)

    await userEvent.click(await screen.findByRole('button', { name: 'Generate groups' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't generate: Something went wrong")
    expect(screen.getByRole('button', { name: 'Generate groups' })).toBeEnabled()
  })
})
