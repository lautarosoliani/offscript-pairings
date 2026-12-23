import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { vi } from 'vitest'
import type { PairingRun } from '@/api/types'
import { TooltipProvider } from '@/components/ui/tooltip'

/** A fresh client per test, with retries off so failures show up immediately. */
export function createTestQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
}

export function wrapperFor(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>
        <TooltipProvider>{children}</TooltipProvider>
      </QueryClientProvider>
    )
  }
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

/** Replaces fetch with a mock that returns the given responses in order. */
export function mockFetch(...responses: (Response | Error)[]) {
  const fn = vi.fn<typeof fetch>()
  for (const r of responses) {
    if (r instanceof Error) fn.mockRejectedValueOnce(r)
    else fn.mockResolvedValueOnce(r)
  }
  vi.stubGlobal('fetch', fn)
  return fn
}

export function makeRun(overrides: Partial<PairingRun> = {}): PairingRun {
  return {
    id: 'run_1',
    month: '2027-04',
    createdAt: '2027-04-01T12:00:00.000Z',
    groups: [
      {
        position: 1,
        anchorRegion: { id: 'boston', name: 'Boston' },
        womenOnly: false,
        members: [
          { id: 'm_001', name: 'Mike Sullivan', region: 'boston', handicap: 12.4, gender: 'male', groupPreference: 'any' },
        ],
      },
    ],
    warnings: [],
    ...overrides,
  }
}

type Route = Response | Error | (() => Response | Error | Promise<Response>)

/**
 * Replaces fetch with a mock that answers by "METHOD /path" (method defaults to GET).
 * Unknown routes fail the test loudly. Returns the mock to inspect calls.
 */
export function mockApi(routes: Record<string, Route>) {
  const fn = vi.fn<typeof fetch>(async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.pathname : input.url
    const key = `${init?.method ?? 'GET'} ${url}`
    const route = routes[key] ?? routes[url]
    if (!route) throw new Error(`Unexpected request in test: ${key}`)
    const result = typeof route === 'function' ? await route() : route
    if (result instanceof Error) throw result
    return result.clone()
  })
  vi.stubGlobal('fetch', fn)
  return fn
}

export function renderWithClient(ui: ReactNode, client = createTestQueryClient()) {
  return { client, ...render(ui, { wrapper: wrapperFor(client) }) }
}

export const regionsFixture = [
  { id: 'boston', name: 'Boston', neighbors: ['metro_west', 'north_shore', 'south_shore'] },
  { id: 'north_shore', name: 'North Shore', neighbors: ['boston'] },
]
