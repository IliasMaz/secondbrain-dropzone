import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from './routes.tsx'

const emptyList = {
  data: [],
  meta: {
    current_page: 1,
    from: null,
    last_page: 1,
    path: '/api/items',
    per_page: 15,
    to: null,
    total: 0,
  },
  links: { first: null, last: null, prev: null, next: null },
}

const detail = {
  id: 'abc',
  type: 'link',
  status: 'ready',
  title: 'Databases',
  summary: 'A short summary.',
  category: 'technology',
  source_url: 'https://example.com/db',
  error: null,
  created_at: '2026-12-16T12:00:00+00:00',
  content: 'Extracted text',
}

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.startsWith('/api/items/')) {
        return jsonResponse({ data: detail })
      }
      return jsonResponse(emptyList)
    }),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function renderPath(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
}

describe('routing', () => {
  it('renders the inbox at /', async () => {
    renderPath('/')
    expect(screen.getByRole('heading', { name: 'Inbox' })).toBeInTheDocument()
    expect(await screen.findByText('No saved items.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Inbox' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Search' })).toBeInTheDocument()
  })

  it('renders item detail at /items/:id', async () => {
    renderPath('/items/abc')
    expect(
      await screen.findByRole('heading', { name: 'Databases' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Extracted text')).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Search' }),
    ).not.toBeInTheDocument()
  })

  it('renders search at /search', () => {
    renderPath('/search')
    expect(screen.getByRole('heading', { name: 'Search' })).toBeInTheDocument()
    expect(
      screen.getByRole('navigation', { name: 'Primary' }),
    ).toBeInTheDocument()
  })

  it('renders not found for an unknown path and keeps the header', () => {
    renderPath('/missing')
    expect(
      screen.getByRole('heading', { name: 'Not found' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Inbox' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Search' })).toBeInTheDocument()
  })
})
