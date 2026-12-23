import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { vi } from 'vitest'
import type { PairingRun } from '@/api/types'

/** A fresh client per test, with retries off so failures show up immediately. */
export function createTestQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
}

export function wrapperFor(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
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
