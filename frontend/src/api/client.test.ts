import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ApiError,
  categoryLabel,
  createItem,
  getItem,
  listItems,
  retryItem,
  searchItems,
  type Item,
} from './client.ts'

function sampleItem(overrides: Partial<Item> = {}): Item {
  return {
    id: 1,
    type: 'link',
    status: 'ready',
    title: 'Databases',
    summary: 'A short summary.',
    category: 'technology',
    source_url: 'https://example.com/db',
    error: null,
    created_at: '2026-12-16T12:00:00+00:00',
    ...overrides,
  }
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function stubFetch(status: number, body: unknown) {
  const fetchMock = vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >(async () => jsonResponse(status, body))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function requestParts(fetchMock: ReturnType<typeof stubFetch>): {
  url: string
  init?: RequestInit
} {
  const call = fetchMock.mock.calls[0]
  if (call === undefined) {
    throw new Error('fetch was not called')
  }
  const [url, init] = call
  return { url: String(url), init }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('API client URLs', () => {
  it('sends the category slug on the items list', async () => {
    const fetchMock = stubFetch(200, { data: [], meta: {}, links: {} })

    await listItems({ page: 2, category: 'movies-tv' })
    expect(requestParts(fetchMock).url).toBe(
      '/api/items?page=2&category=movies-tv',
    )

    fetchMock.mockClear()
    await listItems({ page: 1, category: '' })
    expect(requestParts(fetchMock).url).toBe('/api/items?page=1')

    fetchMock.mockClear()
    await listItems()
    expect(requestParts(fetchMock).url).toBe('/api/items')
    expect(requestParts(fetchMock).init?.method ?? 'GET').toBe('GET')
  })

  it('builds item, retry, and search URLs', async () => {
    const fetchMock = stubFetch(200, { data: sampleItem() })

    await getItem('id/1')
    expect(requestParts(fetchMock).url).toBe('/api/items/id%2F1')

    fetchMock.mockClear()
    fetchMock.mockImplementation(async () =>
      jsonResponse(200, { data: sampleItem({ status: 'pending' }) }),
    )
    await retryItem(9)
    expect(requestParts(fetchMock)).toMatchObject({
      url: '/api/items/9/retry',
      init: { method: 'POST' },
    })

    fetchMock.mockClear()
    fetchMock.mockImplementation(async () => jsonResponse(200, { data: [] }))
    await searchItems({ q: 'databases' })
    expect(requestParts(fetchMock).url).toBe(
      '/api/search?q=databases&limit=20&mode=hybrid',
    )

    fetchMock.mockClear()
    await searchItems({ q: 'a b', limit: 5, mode: 'keyword' })
    expect(requestParts(fetchMock).url).toBe(
      '/api/search?q=a+b&limit=5&mode=keyword',
    )

    fetchMock.mockClear()
    await searchItems({ q: 'ocr', mode: 'vector' })
    expect(requestParts(fetchMock).url).toBe(
      '/api/search?q=ocr&limit=20&mode=vector',
    )
  })
})

describe('categories', () => {
  it('labels known slugs and falls back to the raw value', () => {
    expect(categoryLabel('movies-tv')).toBe('Movies & TV')
    expect(categoryLabel('technology')).toBe('Technology')
    expect(categoryLabel('not-a-slug')).toBe('not-a-slug')
  })
})

describe('API client bodies and responses', () => {
  it('posts multipart url or file without setting Content-Type', async () => {
    const created = {
      id: 'abc',
      type: 'link',
      status: 'pending',
      created_at: '2026-12-16T12:00:00+00:00',
    }
    const fetchMock = stubFetch(202, { data: created })

    await expect(
      createItem({ url: 'https://example.com/article' }),
    ).resolves.toEqual(created)
    const urlCall = requestParts(fetchMock)
    expect(urlCall.init?.method).toBe('POST')
    expect(urlCall.init?.body).toBeInstanceOf(FormData)
    expect((urlCall.init?.body as FormData).get('url')).toBe(
      'https://example.com/article',
    )
    expect((urlCall.init?.body as FormData).get('file')).toBeNull()
    expect(new Headers(urlCall.init?.headers).get('Content-Type')).toBeNull()
    expect(new Headers(urlCall.init?.headers).get('Accept')).toBe(
      'application/json',
    )

    const file = new File(['hello'], 'note.pdf', { type: 'application/pdf' })
    fetchMock.mockClear()
    fetchMock.mockImplementation(async () =>
      jsonResponse(202, { data: { ...created, id: 4, type: 'pdf' } }),
    )
    await createItem({ file })
    const fileCall = requestParts(fetchMock)
    const body = fileCall.init?.body as FormData
    expect(body.get('file')).toBe(file)
    expect(body.get('url')).toBeNull()
    expect(new Headers(fileCall.init?.headers).get('Content-Type')).toBeNull()
  })

  it('parses list, detail, and search payloads', async () => {
    const item = sampleItem()
    const list = {
      data: [item],
      meta: {
        current_page: 1,
        from: 1,
        last_page: 3,
        path: 'http://127.0.0.1:8000/api/items',
        per_page: 15,
        to: 1,
        total: 40,
      },
      links: {
        first: 'http://127.0.0.1:8000/api/items?page=1',
        last: 'http://127.0.0.1:8000/api/items?page=3',
        prev: null,
        next: 'http://127.0.0.1:8000/api/items?page=2',
      },
    }
    const fetchMock = stubFetch(200, list)
    await expect(listItems({ page: 1 })).resolves.toEqual(list)

    const detail = { ...item, content: 'Extracted article text' }
    fetchMock.mockImplementation(async () =>
      jsonResponse(200, { data: detail }),
    )
    await expect(getItem(item.id)).resolves.toEqual(detail)

    const hits = [{ item, score: 0.42 }]
    fetchMock.mockImplementation(async () => jsonResponse(200, { data: hits }))
    await expect(
      searchItems({ q: 'databases', mode: 'hybrid' }),
    ).resolves.toEqual(hits)
  })
})

describe('API client errors', () => {
  it('maps a 422 payload to field errors', async () => {
    stubFetch(422, {
      message: 'The url field is required.',
      errors: { url: ['The url field is required.'] },
    })

    try {
      await createItem({ url: 'https://example.com' })
      expect.fail('expected an ApiError')
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError)
      const apiError = error as ApiError
      expect(apiError.status).toBe(422)
      expect(apiError.message).toBe('The url field is required.')
      expect(apiError.fieldErrors).toEqual({
        url: ['The url field is required.'],
      })
    }
  })

  it('maps other error payloads to message only', async () => {
    const fetchMock = stubFetch(500, { message: 'Server error' })

    try {
      await getItem(1)
      expect.fail('expected an ApiError')
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError)
      const apiError = error as ApiError
      expect(apiError.status).toBe(500)
      expect(apiError.message).toBe('Server error')
      expect(apiError.fieldErrors).toBeUndefined()
    }

    fetchMock.mockImplementation(
      async () =>
        new Response('nope', { status: 404, statusText: 'Not Found' }),
    )
    try {
      await getItem(2)
      expect.fail('expected an ApiError')
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError)
      const apiError = error as ApiError
      expect(apiError.status).toBe(404)
      expect(apiError.message).toBe('nope')
      expect(apiError.fieldErrors).toBeUndefined()
    }

    fetchMock.mockImplementation(
      async () =>
        new Response(null, { status: 503, statusText: 'Service Unavailable' }),
    )
    try {
      await retryItem(3)
      expect.fail('expected an ApiError')
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError)
      const apiError = error as ApiError
      expect(apiError.status).toBe(503)
      expect(apiError.message).toBe('Service Unavailable')
      expect(apiError.fieldErrors).toBeUndefined()
    }
  })
})
