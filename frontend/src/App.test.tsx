import { render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import App from './App.tsx'

afterEach(() => {
  vi.restoreAllMocks()
})

test('renders the shell and calls the relative health endpoint', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ status: 'ok' }),
    }),
  )

  render(<App />)

  expect(
    screen.getByRole('heading', { name: 'SecondBrain Dropzone' }),
  ).toBeTruthy()
  expect(await screen.findByTestId('health')).toHaveTextContent('ok')
  expect(fetch).toHaveBeenCalledWith('/api/health')
})
