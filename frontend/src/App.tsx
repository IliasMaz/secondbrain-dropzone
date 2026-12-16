import { useEffect, useState } from 'react'

export default function App() {
  const [health, setHealth] = useState('loading')

  useEffect(() => {
    let cancelled = false

    fetch('/api/health')
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${String(response.status)}`)
        }

        return (await response.json()) as { status?: string }
      })
      .then((body) => {
        if (!cancelled) {
          setHealth(body.status ?? 'unknown')
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHealth('unreachable')
        }
      })

    return () => {
      cancelled = true
    }
  }, [])

  return (
    <main>
      <h1>SecondBrain Dropzone</h1>
      <p>
        API health: <span data-testid="health">{health}</span>
      </p>
    </main>
  )
}
