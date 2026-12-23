import type {
  ApiErrorBody,
  HistoryResponse,
  Member,
  MembersResponse,
  PairingRun,
  Region,
  RegionsResponse,
  RunSummary,
} from './types'

/** An error from the API, or `network` when it couldn't be reached at all. */
export class ApiError extends Error {
  readonly status: number
  readonly code: ApiErrorBody['error']['code'] | 'network' | 'unknown'

  constructor(status: number, code: ApiError['code'], message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

const isErrorBody = (body: unknown): body is ApiErrorBody =>
  typeof body === 'object' &&
  body !== null &&
  'error' in body &&
  typeof (body as ApiErrorBody).error?.code === 'string'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, { headers: { Accept: 'application/json' }, ...init })
  } catch {
    throw new ApiError(0, 'network', "Couldn't reach the server. Is the backend running?")
  }

  const body: unknown = await res.json().catch(() => null)
  if (!res.ok) {
    if (isErrorBody(body)) throw new ApiError(res.status, body.error.code, body.error.message)
    throw new ApiError(res.status, 'unknown', `Request failed with status ${res.status}`)
  }
  return body as T
}

const monthPath = (month: string) => `/api/pairings/${encodeURIComponent(month)}`

export const api = {
  getRegions: async (): Promise<Region[]> => (await request<RegionsResponse>('/api/regions')).regions,

  getMembers: async (): Promise<Member[]> => (await request<MembersResponse>('/api/members')).members,

  /** The month's live run, or null if it hasn't been generated yet. */
  getPairings: async (month: string): Promise<PairingRun | null> => {
    try {
      return await request<PairingRun>(monthPath(month))
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return null
      throw err
    }
  },

  generatePairings: (month: string): Promise<PairingRun> =>
    request<PairingRun>(monthPath(month), { method: 'POST' }),

  getHistory: async (month: string): Promise<RunSummary[]> =>
    (await request<HistoryResponse>(`${monthPath(month)}/history`)).runs,
}
