import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { routes } from './routes.tsx'

function renderPath(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
}

describe('routing', () => {
  it('renders the inbox at /', () => {
    renderPath('/')
    expect(screen.getByRole('heading', { name: 'Inbox' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Inbox' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Search' })).toBeInTheDocument()
  })

  it('renders item detail at /items/:id', () => {
    renderPath('/items/abc')
    expect(screen.getByRole('heading', { name: 'Item' })).toBeInTheDocument()
    expect(screen.getByText('Item abc')).toBeInTheDocument()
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
