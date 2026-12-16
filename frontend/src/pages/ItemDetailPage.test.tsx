import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ItemDetail } from '../api/client.ts'
import { POLL_INTERVAL_MS } from '../inbox/usePollWhile.ts'
import { ItemDetailPage } from './ItemDetailPage.tsx'

const POLL_ID = 42
const realSetInterval = window.setInterval.bind(window)
const realClearInterval = window.clearInterval.bind(window)

let pollTick: (() => void) | undefined
let clearedPolls: unknown[]

function detail(overrides: Partial<ItemDetail> = {}): ItemDetail {
  return {
    id: 'abc',
    type: 'audio',
    status: 'failed',
    title: 'Voice note',
    summary: 'A reminder about the film.',
    category: 'movies-tv',
    source_url: 'https://example.com/note',
    error: 'Transcription failed.',
    created_at: '2026-12-16T12:00:00+00:00',
    content: 'Partial transcript of the voice note.',
    tags: ['films'],
    ...overrides,
  }
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function renderDetail(id = 'abc') {
  const router = createMemoryRouter(
    [{ path: '/items/:id', element: <ItemDetailPage /> }],
    { initialEntries: [`/items/${id}`] },
  )
  return render(<RouterProvider router={router} />)
}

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

describe('Item detail', () => {
  it('renders extracted text, the error, and the original url', async () => {
    const fetchMock = vi.fn<
      (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
    >(async () => jsonResponse(200, { data: detail() }))
    vi.stubGlobal('fetch', fetchMock)
    renderDetail()

    expect(
      await screen.findByRole('heading', { name: 'Voice note' }),
    ).toBeInTheDocument()
    expect(screen.getByText('failed')).toBeInTheDocument()
    expect(screen.getByText('Movies & TV')).toBeInTheDocument()
    expect(screen.getByText('A reminder about the film.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Text' })).toBeInTheDocument()
    expect(
      screen.getByText('Partial transcript of the voice note.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Transcription failed.')
    expect(screen.getByRole('link', { name: 'Original link' })).toHaveAttribute(
      'href',
      'https://example.com/note',
    )
    expect(screen.getByText('Tags: films')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/items/abc', expect.anything())
    expect(pollTick).toBeUndefined()
  })

  it('hides retry when the item is not failed', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse(200, {
          data: detail({
            status: 'ready',
            type: 'link',
            error: null,
            content: 'Extracted article text',
            source_url: null,
            title: 'Databases',
          }),
        }),
      ),
    )
    renderDetail()

    expect(
      await screen.findByRole('heading', { name: 'Databases' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Extracted article text')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Retry' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'Original link' }),
    ).not.toBeInTheDocument()
    expect(pollTick).toBeUndefined()
  })

  it('polls while processing and stops when the item is ready', async () => {
    let phase: 'processing' | 'ready' = 'processing'
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse(200, {
          data: detail({
            status: phase,
            error: null,
            title: 'Working title',
            content: phase === 'ready' ? 'Finished transcript' : null,
          }),
        }),
      ),
    )
    renderDetail()

    expect(await screen.findByText('processing')).toBeInTheDocument()
    await waitFor(() => {
      expect(pollTick).toBeTypeOf('function')
    })

    phase = 'ready'
    await act(async () => {
      pollTick?.()
    })

    expect(await screen.findByText('ready')).toBeInTheDocument()
    expect(screen.getByText('Finished transcript')).toBeInTheDocument()
    expect(screen.queryByText('processing')).not.toBeInTheDocument()
    await waitFor(() => {
      expect(clearedPolls).toContain(POLL_ID)
    })
    expect(
      vi
        .mocked(window.setInterval)
        .mock.calls.filter((call) => call[1] === POLL_INTERVAL_MS),
    ).toHaveLength(1)
  })

  it('posts retry and shows a 422 field error', async () => {
    const fetchMock = vi.fn<
      (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
    >(async (_input, init) => {
      if ((init?.method ?? 'GET') === 'POST') {
        return jsonResponse(422, {
          message: 'The given data was invalid.',
          errors: { item: ['Only failed items can be retried.'] },
        })
      }
      return jsonResponse(200, { data: detail() })
    })
    vi.stubGlobal('fetch', fetchMock)
    renderDetail()

    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }))

    expect(
      await screen.findByText('Only failed items can be retried.'),
    ).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/items/abc/retry',
      expect.objectContaining({ method: 'POST' }),
    )
  })

  it('keeps a processing item and keeps polling when a later fetch fails', async () => {
    let fail = false
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        if (fail) {
          return jsonResponse(500, { message: 'Server error' })
        }
        return jsonResponse(200, {
          data: detail({
            status: 'processing',
            error: null,
            title: 'Working title',
            content: 'Partial transcript',
          }),
        })
      }),
    )
    renderDetail()

    expect(
      await screen.findByRole('heading', { name: 'Working title' }),
    ).toBeInTheDocument()
    expect(screen.getByText('processing')).toBeInTheDocument()
    expect(screen.getByText('Partial transcript')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Retry' }),
    ).not.toBeInTheDocument()
    await waitFor(() => {
      expect(pollTick).toBeTypeOf('function')
    })

    fail = true
    await act(async () => {
      pollTick?.()
    })

    expect(await screen.findByRole('alert')).toHaveTextContent('Server error')
    expect(
      screen.getByRole('heading', { name: 'Working title' }),
    ).toBeInTheDocument()
    expect(screen.getByText('processing')).toBeInTheDocument()
    expect(screen.getByText('Partial transcript')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Retry' }),
    ).not.toBeInTheDocument()
    expect(clearedPolls).not.toContain(POLL_ID)
    expect(
      vi
        .mocked(window.setInterval)
        .mock.calls.filter((call) => call[1] === POLL_INTERVAL_MS),
    ).toHaveLength(1)
  })

  it('shows the message when detail cannot be loaded', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse(404, { message: 'Item not found.' })),
    )
    renderDetail()
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Item not found.',
    )
    expect(
      screen.queryByRole('button', { name: 'Retry' }),
    ).not.toBeInTheDocument()
  })
})
