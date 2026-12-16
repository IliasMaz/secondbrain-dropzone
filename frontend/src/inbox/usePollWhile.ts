import { useEffect } from 'react'

/** How often to refresh while a visible item is pending or processing. */
export const POLL_INTERVAL_MS = 3000

export function usePollWhile(active: boolean, onPoll: () => void): void {
  useEffect(() => {
    if (!active) {
      return
    }
    const timer = window.setInterval(onPoll, POLL_INTERVAL_MS)
    return () => {
      window.clearInterval(timer)
    }
  }, [active, onPoll])
}
