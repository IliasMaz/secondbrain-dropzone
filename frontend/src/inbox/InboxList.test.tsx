import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CreatedItem, Item, Paginated } from '../api/client.ts'
import { InboxPage } from '../pages/InboxPage.tsx'
import { POLL_INTERVAL_MS } from './usePollWhile.ts'

const POLL_ID = 42
const realSetInterval = window.setInterval.bind(window)
const realClearInterval = window.clearInterval.bind(window)

let pollTick: (() => void) | undefined
let clearedPolls: unknown[]

function item(overrides: Partial<Item> = {}): Item {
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

function pageOf(
  items: Item[],
  page: {
    current?: number
    last?: number
    prev?: string | null
    next?: string | null
  } = {},
): Paginated<Item> {
  const current = page.current ?? 1
  const last = page.last ?? 1
  return {
    data: items,
    meta: {
      current_page: current,
      from: items.length === 0 ? null : 1,
      last_page: last,
      path: '/api/items',
      per_page: 15,
      to: items.length === 0 ? null : items.length,
      total: items.length,
    },
    links: {
      first: null,
      last: null,
      prev: page.prev ?? null,
      next: page.next ?? null,
    },
  }
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function stubFetch(handler: (url: string, init?: RequestInit) => Response) {
  const fetchMock = vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >(async (input, init) => handler(String(input), init))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function renderInbox(onCreated?: (created: CreatedItem) => void) {
  const router = createMemoryRouter(
    [{ path: '/', element: <InboxPage onCreated={onCreated} /> }],
    { initialEntries: ['/'] },
  )
  return render(<RouterProvider router={router} />)
}

function pollStarts(): number {
  return vi
    .mocked(window.setInterval)
    .mock.calls.filter((call) => call[1] === POLL_INTERVAL_MS).length
}

const savedItems: Item[] = [
  item({
    id: 1,
    status: 'pending',
    title: null,
    category: null,
    summary: null,
    source_url: 'https://example.com/pending',
    type: 'link',
  }),
  item({
    id: 2,
    status: 'processing',
    title: 'Voice note',
    type: 'audio',
    category: null,
    summary: null,
    source_url: null,
  }),
  item({
    id: 3,
    status: 'ready',
    title: 'Pasta',
    type: 'pdf',
    category: 'recipes',
    summary: 'Boil water.',
    tags: ['postgres', 'indexes'],
  }),
  item({
    id: 4,
    status: 'ready',
    title: 'Inception',
    type: 'link',
    category: 'movies-tv',
    summary: 'A film about dreams.',
  }),
  item({
    id: 5,
    status: 'failed',
    title: 'Broken link',
    type: 'link',
    category: 'work',
    summary: null,
    error: 'Could not fetch the page.',
  }),
  item({
    id: 6,
    status: 'ready',
    title: 'Databases',
    category: 'technology',
    summary: 'A short summary.',
  }),
]

beforeEach(() => {
  pollTick = undefined
  clearedPolls = []
  vi.spyOn(window, 'setInterval').mockImplementation(
    (handler, timeout, ...args) => {
      if (timeout === POLL_INTERVAL_MS) {
        pollTick = handler as () => void
        return POLL_ID
      }
      return realSetInterval(handler, timeout, ...args)
    },
  )
  vi.spyOn(window, 'clearInterval').mockImplementation((id) => {
    if (id === POLL_ID) {
      clearedPolls.push(id)
      return
    }
    realClearInterval(id)
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('Inbox list', () => {
  it('renders statuses, category labels, and title fallbacks', async () => {
    stubFetch(() => jsonResponse(200, pageOf(savedItems)))
    renderInbox()

    const list = await screen.findByRole('list', { name: 'Saved items' })
    expect(within(list).getByText('pending')).toBeInTheDocument()
    expect(within(list).getByText('processing')).toBeInTheDocument()
    expect(within(list).getAllByText('ready')).toHaveLength(3)
    expect(within(list).getByText('failed')).toBeInTheDocument()

    expect(
      within(list).getByRole('link', { name: 'https://example.com/pending' }),
    ).toHaveAttribute('href', '/items/1')
    expect(
      within(list).getByRole('link', { name: 'Voice note' }),
    ).toHaveAttribute('href', '/items/2')
    expect(within(list).getAllByText('Not categorized yet')).toHaveLength(2)
    expect(within(list).getByText('Recipes')).toBeInTheDocument()
    expect(within(list).getByText('Movies & TV')).toBeInTheDocument()
    expect(within(list).getByText('Work')).toBeInTheDocument()
    expect(within(list).getByText('Technology')).toBeInTheDocument()
    expect(within(list).getByText('Type: audio')).toBeInTheDocument()
    expect(within(list).getByText('Type: pdf')).toBeInTheDocument()
    expect(within(list).getByText('Boil water.')).toBeInTheDocument()
    expect(within(list).getAllByText('No summary yet')).toHaveLength(3)
    expect(
      within(list).getByText('Tags: postgres, indexes'),
    ).toBeInTheDocument()
    expect(
      within(list).getAllByText('2026-12-16T12:00:00+00:00').length,
    ).toBeGreaterThan(0)

    const select = screen.getByLabelText('Category')
    for (const label of [
      'All',
      'Technology',
      'Recipes',
      'Movies & TV',
      'Ideas',
      'Work',
      'Personal',
    ]) {
      expect(
        within(select).getByRole('option', { name: label }),
      ).toBeInTheDocument()
    }

    expect(within(list).getAllByRole('button', { name: 'Retry' })).toHaveLength(
      1,
    )
  })

  it('sends the category slug and omits it for All', async () => {
    const fetchMock = stubFetch(() => jsonResponse(200, pageOf([])))
    renderInbox()
    await screen.findByText('No saved items.')

    fireEvent.change(screen.getByLabelText('Category'), {
      target: { value: 'movies-tv' },
    })

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/items?page=1&category=movies-tv',
        expect.anything(),
      )
    })

    fireEvent.change(screen.getByLabelText('Category'), {
      target: { value: '' },
    })

    await waitFor(() => {
      const urls = fetchMock.mock.calls.map((call) => String(call[0]))
      expect(urls.at(-1)).toBe('/api/items?page=1')
    })
  })

  it('pages with the client instead of the link URL', async () => {
    const fetchMock = stubFetch((url) => {
      if (url.includes('page=2')) {
        return jsonResponse(
          200,
          pageOf([item({ id: 9, title: 'Page two' })], {
            current: 2,
            last: 2,
            prev: '/api/items?page=1',
            next: null,
          }),
        )
      }
      return jsonResponse(
        200,
        pageOf([item()], {
          current: 1,
          last: 2,
          prev: null,
          next: 'http://127.0.0.1:8000/api/items?page=2',
        }),
      )
    })
    renderInbox()

    expect(
      await screen.findByRole('button', { name: 'Previous' }),
    ).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))

    expect(
      await screen.findByRole('link', { name: 'Page two' }),
    ).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/items?page=2',
      expect.anything(),
    )
    expect(fetchMock.mock.calls.map((call) => String(call[0]))).not.toContain(
      'http://127.0.0.1:8000/api/items?page=2',
    )
    expect(screen.getByRole('button', { name: 'Previous' })).toBeEnabled()
    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument()
  })

  it('polls while an item is pending and stops when it is ready', async () => {
    const pending = item({ id: 1, status: 'pending', title: 'Waiting' })
    const ready = item({ id: 1, status: 'ready', title: 'Waiting' })
    let phase: 'pending' | 'ready' = 'pending'
    stubFetch(() =>
      jsonResponse(200, pageOf([phase === 'pending' ? pending : ready])),
    )
    renderInbox()

    expect(await screen.findByText('pending')).toBeInTheDocument()
    await waitFor(() => {
      expect(pollTick).toBeTypeOf('function')
    })
    expect(pollStarts()).toBe(1)

    phase = 'ready'
    await act(async () => {
      pollTick?.()
    })

    expect(await screen.findByText('ready')).toBeInTheDocument()
    expect(screen.queryByText('pending')).not.toBeInTheDocument()
    await waitFor(() => {
      expect(clearedPolls).toContain(POLL_ID)
    })
    expect(pollStarts()).toBe(1)
  })

  it('does not poll when every visible item is settled', async () => {
    stubFetch(() =>
      jsonResponse(
        200,
        pageOf([
          item({ status: 'ready' }),
          item({ id: 2, status: 'failed', title: 'Nope' }),
        ]),
      ),
    )
    renderInbox()
    expect(await screen.findByText('ready')).toBeInTheDocument()
    expect(pollTick).toBeUndefined()
    expect(pollStarts()).toBe(0)
  })

  it('clears the poll when the list unmounts', async () => {
    stubFetch(() =>
      jsonResponse(
        200,
        pageOf([item({ status: 'processing', title: 'Working' })]),
      ),
    )
    const view = renderInbox()
    expect(await screen.findByText('processing')).toBeInTheDocument()
    await waitFor(() => {
      expect(pollTick).toBeTypeOf('function')
    })

    view.unmount()
    expect(clearedPolls).toContain(POLL_ID)
  })

  it('retries only a failed item and shows an ApiError', async () => {
    const failed = item({
      id: 5,
      status: 'failed',
      title: 'Broken link',
      error: 'Could not fetch the page.',
    })
    const fetchMock = stubFetch((_url, init) => {
      if ((init?.method ?? 'GET') === 'POST') {
        return jsonResponse(422, {
          message: 'The item is not failed.',
          errors: { status: ['The item is not failed.'] },
        })
      }
      return jsonResponse(
        200,
        pageOf([failed, item({ id: 6, title: 'Ready item' })]),
      )
    })
    renderInbox()

    const list = await screen.findByRole('list', { name: 'Saved items' })
    expect(within(list).getAllByRole('button', { name: 'Retry' })).toHaveLength(
      1,
    )

    fireEvent.click(within(list).getByRole('button', { name: 'Retry' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The item is not failed.',
    )
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/items/5/retry',
      expect.objectContaining({ method: 'POST' }),
    )
    expect(
      fetchMock.mock.calls.filter((call) => call[1]?.method === 'POST'),
    ).toHaveLength(1)
  })

  it('reloads the list after a successful retry and after create', async () => {
    const failed = item({ id: 5, status: 'failed', title: 'Broken link' })
    const created: CreatedItem = {
      id: 'new',
      type: 'link',
      status: 'pending',
      created_at: '2026-12-16T12:05:00+00:00',
    }
    let retried = false
    const fetchMock = stubFetch((url, init) => {
      const method = init?.method ?? 'GET'
      if (method === 'POST' && url.endsWith('/retry')) {
        retried = true
        return jsonResponse(200, { data: { ...failed, status: 'pending' } })
      }
      if (method === 'POST') {
        return jsonResponse(202, { data: created })
      }
      if (retried) {
        return jsonResponse(
          200,
          pageOf([item({ id: 5, status: 'pending', title: 'Broken link' })]),
        )
      }
      return jsonResponse(200, pageOf([failed]))
    })
    const onCreated = vi.fn()
    renderInbox(onCreated)

    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('pending')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/items/5/retry',
      expect.objectContaining({ method: 'POST' }),
    )

    const getsBeforeCreate = fetchMock.mock.calls.filter(
      (call) => (call[1]?.method ?? 'GET') === 'GET',
    ).length
    fireEvent.change(screen.getByLabelText('Link'), {
      target: { value: 'https://example.com/from-page' },
    })
    fireEvent.submit(screen.getByRole('form', { name: 'Add a link' }))

    expect(await screen.findByText('Added, processing…')).toBeInTheDocument()
    expect(onCreated).toHaveBeenCalledWith(created)
    await waitFor(() => {
      const gets = fetchMock.mock.calls.filter(
        (call) => (call[1]?.method ?? 'GET') === 'GET',
      ).length
      expect(gets).toBeGreaterThan(getsBeforeCreate)
    })
  })

  it('shows the message from a failed list request', async () => {
    stubFetch(() => jsonResponse(500, { message: 'Server error' }))
    renderInbox()
    expect(await screen.findByRole('alert')).toHaveTextContent('Server error')
  })
})
