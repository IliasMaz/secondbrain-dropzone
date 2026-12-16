import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Item, SearchHit } from '../api/client.ts'
import { routes } from '../routes.tsx'

function item(overrides: Partial<Item> = {}): Item {
  return {
    id: '1',
    type: 'link',
    status: 'ready',
    title: 'Databases',
    summary: 'A short summary.',
    category: 'technology',
    source_url: 'https://example.com/db',
    error: null,
    created_at: '2026-11-02T08:00:00+00:00',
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

function requestUrl(fetchMock: ReturnType<typeof stubFetch>): string {
  const call = fetchMock.mock.calls[0]
  if (call === undefined) {
    throw new Error('fetch was not called')
  }
  return String(call[0])
}

function renderSearch(path = '/search') {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

function searchInput(): HTMLElement {
  return screen.getByLabelText('Search')
}

function submitSearch(value: string) {
  fireEvent.change(searchInput(), { target: { value } })
  fireEvent.click(screen.getByRole('button', { name: 'Search' }))
}

function rowAt(rows: HTMLElement[], index: number): HTMLElement {
  const row = rows[index]
  expect(row).toBeDefined()
  if (row === undefined) {
    throw new Error(`missing result row ${index}`)
  }
  return row
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Search page', () => {
  it('sends the trimmed, encoded query and keeps it in the URL', async () => {
    const fetchMock = stubFetch(200, { data: [] })
    const router = renderSearch()

    submitSearch('  pasta & rice  ')

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
    expect(requestUrl(fetchMock)).toBe(
      '/api/search?q=pasta+%26+rice&limit=20&mode=hybrid',
    )
    expect(new URLSearchParams(router.state.location.search).get('q')).toBe(
      'pasta & rice',
    )
    expect(screen.getByLabelText('Search')).toHaveValue('pasta & rice')
  })

  it('loads the query from the URL', async () => {
    const fetchMock = stubFetch(200, { data: [] })

    renderSearch('/search?q=pasta+%26+rice')

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
    expect(requestUrl(fetchMock)).toBe(
      '/api/search?q=pasta+%26+rice&limit=20&mode=hybrid',
    )
    expect(screen.getByLabelText('Search')).toHaveValue('pasta & rice')
  })

  it('renders hits in rank order with category, summary, and date', async () => {
    const hits: SearchHit[] = [
      {
        item: item({
          id: 'first',
          title: 'Database primer',
          category: 'technology',
          summary: 'Indexes and queries',
          created_at: '2026-11-02T08:00:00+00:00',
        }),
        score: 0.9,
      },
      {
        item: item({
          id: 'second',
          title: null,
          source_url: 'https://example.com/shows',
          category: 'movies-tv',
          summary: 'A film note',
          created_at: '2026-01-15T08:00:00+00:00',
        }),
        score: 0.4,
      },
      {
        item: item({
          id: 'third',
          title: null,
          source_url: null,
          category: null,
          summary: null,
          created_at: '2026-03-01T00:00:00+00:00',
        }),
        score: 0.1,
      },
    ]
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse(200, { data: hits })),
    )
    renderSearch()

    submitSearch('databases')

    const list = await screen.findByRole('list')
    const rows = within(list).getAllByRole('listitem')
    expect(rows).toHaveLength(3)
    const first = rowAt(rows, 0)
    const second = rowAt(rows, 1)
    const third = rowAt(rows, 2)

    expect(
      within(first).getByRole('link', { name: 'Database primer' }),
    ).toHaveAttribute('href', '/items/first')
    expect(first).toHaveTextContent('Technology')
    expect(first).toHaveTextContent('Indexes and queries')
    expect(first).toHaveTextContent('2 Nov 2026')

    expect(
      within(second).getByRole('link', { name: 'https://example.com/shows' }),
    ).toHaveAttribute('href', '/items/second')
    expect(second).toHaveTextContent('Movies & TV')
    expect(second).toHaveTextContent('A film note')
    expect(second).toHaveTextContent('15 Jan 2026')

    expect(
      within(third).getByRole('link', { name: 'Untitled' }),
    ).toHaveAttribute('href', '/items/third')
    expect(third).toHaveTextContent('Uncategorized')
    expect(third).toHaveTextContent('No summary')
    expect(third).toHaveTextContent('1 Mar 2026')
  })

  it('shows an empty result message', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse(200, { data: [] })),
    )
    renderSearch()

    submitSearch('nothing saved')

    expect(await screen.findByText('No matching items.')).toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('blocks an empty query without fetching', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const router = renderSearch()

    submitSearch('   ')

    expect(fetchMock).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a search query.')
    expect(
      new URLSearchParams(router.state.location.search).get('q'),
    ).toBeNull()
  })

  it('blocks a query longer than 2000 characters without fetching', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    renderSearch()

    expect(searchInput()).toHaveAttribute('maxLength', '2000')
    submitSearch('a'.repeat(2001))

    expect(fetchMock).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Use 2000 characters or fewer.',
    )
  })

  it('shows the first 422 field error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse(422, {
          message: 'The given data was invalid.',
          errors: { q: ['The q field is invalid.'] },
        }),
      ),
    )
    renderSearch()

    submitSearch('databases')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The q field is invalid.',
    )
    expect(
      screen.queryByText('The given data was invalid.'),
    ).not.toBeInTheDocument()
  })

  it('shows the 422 message when there is no field error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse(422, { message: 'The q field is required.' }),
      ),
    )
    renderSearch()

    submitSearch('databases')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The q field is required.',
    )
  })

  it('searches again when the same query is submitted after a 503', async () => {
    const fetchMock = vi
      .fn<() => Promise<Response>>()
      .mockResolvedValueOnce(
        jsonResponse(503, { message: 'Search is temporarily unavailable.' }),
      )
      .mockResolvedValueOnce(
        jsonResponse(200, {
          data: [
            {
              item: item({ id: 'first', title: 'Database primer' }),
              score: 0.4,
            },
          ],
        }),
      )
    vi.stubGlobal('fetch', fetchMock)
    renderSearch()

    submitSearch('databases')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Search is temporarily unavailable.',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Search' }))

    expect(
      await screen.findByRole('link', { name: 'Database primer' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('shows the 503 message', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse(503, { message: 'Search is temporarily unavailable.' }),
      ),
    )
    renderSearch()

    submitSearch('databases')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Search is temporarily unavailable.',
    )
  })

  it('disables submit while the search is loading', async () => {
    let resolveFetch: (response: Response) => void = () => {}
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve
        }),
    )
    vi.stubGlobal('fetch', fetchMock)
    renderSearch()

    submitSearch('databases')

    const button = screen.getByRole('button', { name: 'Search' })
    await waitFor(() => {
      expect(button).toBeDisabled()
    })
    expect(screen.getByText('Searching...')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)

    resolveFetch(jsonResponse(200, { data: [] }))

    await waitFor(() => {
      expect(button).toBeEnabled()
    })
    expect(screen.getByText('No matching items.')).toBeInTheDocument()
  })
})
