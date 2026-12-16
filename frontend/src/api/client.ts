import { ApiError, type FieldErrors } from './errors.ts'
import type {
  CategorySlug,
  CreatedItem,
  CreateItemInput,
  Item,
  ItemDetail,
  ItemId,
  Paginated,
  SearchHit,
  SearchMode,
} from './types.ts'

export { ApiError }
export type { FieldErrors }
export { CATEGORIES, categoryLabel } from './types.ts'
export type {
  CategorySlug,
  CreatedItem,
  CreateItemInput,
  Item,
  ItemDetail,
  ItemId,
  ItemStatus,
  ItemType,
  Paginated,
  PaginationLinks,
  PaginationMeta,
  SearchHit,
  SearchMode,
} from './types.ts'

/** Same-origin API root. The dev server attaches the bearer token. */
const API_ROOT = '/api'

export async function createItem(input: CreateItemInput): Promise<CreatedItem> {
  const body = new FormData()
  if ('url' in input) {
    body.append('url', input.url)
  } else {
    body.append('file', input.file)
  }

  const payload = await request(`${API_ROOT}/items`, { method: 'POST', body })
  return unwrapData(payload) as CreatedItem
}

export async function listItems(
  query: { page?: number; category?: CategorySlug } = {},
): Promise<Paginated<Item>> {
  const payload = await request(
    withQuery(`${API_ROOT}/items`, {
      page: query.page,
      category: query.category,
    }),
  )
  if (!isRecord(payload) || !Array.isArray(payload.data)) {
    throw new ApiError(0, 'Unexpected response shape')
  }
  return payload as unknown as Paginated<Item>
}

export async function getItem(id: ItemId): Promise<ItemDetail> {
  const payload = await request(itemPath(id))
  return unwrapData(payload) as ItemDetail
}

export async function retryItem(id: ItemId): Promise<Item> {
  const payload = await request(`${itemPath(id)}/retry`, { method: 'POST' })
  return unwrapData(payload) as Item
}

export async function searchItems(query: {
  q: string
  limit?: number
  mode?: SearchMode
}): Promise<SearchHit[]> {
  const payload = await request(
    withQuery(`${API_ROOT}/search`, {
      q: query.q,
      limit: query.limit ?? 20,
      mode: query.mode ?? 'hybrid',
    }),
  )
  const data = unwrapData(payload)
  if (!Array.isArray(data)) {
    throw new ApiError(0, 'Unexpected response shape')
  }
  return data as SearchHit[]
}

async function request(path: string, init?: RequestInit): Promise<unknown> {
  const headers = new Headers(init?.headers)
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json')
  }

  const response = await fetch(path, { ...init, headers })
  if (!response.ok) {
    throw await toApiError(response)
  }
  if (response.status === 204) {
    return undefined
  }
  return response.json() as Promise<unknown>
}

async function toApiError(response: Response): Promise<ApiError> {
  const raw = await response.text()
  let message = response.statusText || `Request failed (${response.status})`
  let fieldErrors: FieldErrors | undefined

  if (raw !== '') {
    try {
      const body: unknown = JSON.parse(raw)
      if (
        isRecord(body) &&
        typeof body.message === 'string' &&
        body.message !== ''
      ) {
        message = body.message
      } else if (!isRecord(body)) {
        message = raw
      }
      if (
        response.status === 422 &&
        isRecord(body) &&
        isFieldErrors(body.errors)
      ) {
        fieldErrors = body.errors
      }
    } catch {
      message = raw
    }
  }

  return new ApiError(response.status, message, fieldErrors)
}

function unwrapData(payload: unknown): unknown {
  if (!isRecord(payload) || !('data' in payload)) {
    throw new ApiError(0, 'Unexpected response shape')
  }
  return payload.data
}

function itemPath(id: ItemId): string {
  return `${API_ROOT}/items/${encodeURIComponent(String(id))}`
}

function withQuery(
  path: string,
  query: Record<string, string | number | undefined>,
): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === '') {
      continue
    }
    params.set(key, String(value))
  }
  const qs = params.toString()
  return qs === '' ? path : `${path}?${qs}`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isFieldErrors(value: unknown): value is FieldErrors {
  if (!isRecord(value)) {
    return false
  }
  return Object.values(value).every(
    (entry) =>
      Array.isArray(entry) && entry.every((item) => typeof item === 'string'),
  )
}
