import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router'
import { getItem, retryItem, type ItemDetail } from '../api/client.ts'
import { CategoryValue, StatusBadge, TagLine } from '../inbox/ItemFields.tsx'
import {
  apiErrorMessage,
  displayText,
  extractedText,
  httpUrl,
  isInProgress,
  itemLabel,
} from '../inbox/itemDisplay.ts'
import { usePollWhile } from '../inbox/usePollWhile.ts'

interface DetailSnapshot {
  id: string
  item: ItemDetail | null
  error: string | null
}

export function ItemDetailPage() {
  const { id } = useParams()
  const [snapshot, setSnapshot] = useState<DetailSnapshot | null>(null)
  const [actionError, setActionError] = useState<{
    id: string
    message: string
  } | null>(null)
  const [retrying, setRetrying] = useState(false)
  const requestId = useRef(0)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const load = useCallback(async () => {
    if (id === undefined || id === '') {
      return
    }
    const request = ++requestId.current
    const requestedId = id
    try {
      const item = await getItem(requestedId)
      if (!mounted.current || requestId.current !== request) {
        return
      }
      setSnapshot({ id: requestedId, item, error: null })
    } catch (caught) {
      if (!mounted.current || requestId.current !== request) {
        return
      }
      setSnapshot((current) => ({
        id: requestedId,
        item: current?.id === requestedId ? current.item : null,
        error: apiErrorMessage(caught),
      }))
    }
  }, [id])

  useEffect(() => {
    // Fetch on the next turn so the detail update is not a setState inside the effect.
    const timer = window.setTimeout(() => {
      void load()
    }, 0)
    return () => {
      window.clearTimeout(timer)
    }
  }, [load])

  const poll = useCallback(() => {
    void load()
  }, [load])

  const current = snapshot !== null && snapshot.id === id ? snapshot : null
  const item = current?.item ?? null
  usePollWhile(item !== null && isInProgress(item.status), poll)

  async function onRetry() {
    if (id === undefined || item === null || retrying) {
      return
    }
    setRetrying(true)
    setActionError(null)
    try {
      await retryItem(id)
      await load()
    } catch (caught) {
      if (mounted.current) {
        setActionError({ id, message: apiErrorMessage(caught) })
      }
    } finally {
      if (mounted.current) {
        setRetrying(false)
      }
    }
  }

  const loading = id !== undefined && id !== '' && current === null
  const retryError =
    actionError !== null && actionError.id === id ? actionError.message : null
  const original = item === null ? null : httpUrl(item.source_url)

  return (
    <section className="item-detail" aria-busy={loading}>
      <h1>{item === null ? 'Item' : itemLabel(item)}</h1>
      {loading ? <p role="status">Loading…</p> : null}
      {current?.error !== null && current?.error !== undefined ? (
        <p className="inbox-error" role="alert">
          {current.error}
        </p>
      ) : null}
      {id === undefined || id === '' ? <p>Missing item id.</p> : null}

      {item !== null ? (
        <>
          <p>
            <StatusBadge status={item.status} />
          </p>
          <p>
            Category: <CategoryValue category={item.category} />
          </p>
          <p className="item-summary">
            {displayText(item.summary, 'No summary yet')}
          </p>
          <TagLine tags={item.tags} />
          <section className="item-content-block" aria-label="Extracted text">
            <h2>Text</h2>
            <p className="item-content">{extractedText(item)}</p>
          </section>
          {item.status === 'failed' &&
          item.error !== null &&
          item.error.trim() !== '' ? (
            <p className="inbox-error" role="alert">
              {item.error}
            </p>
          ) : null}
          {original !== null ? (
            <p>
              <a href={original}>Original link</a>
            </p>
          ) : null}
          {item.status === 'failed' ? (
            <button
              type="button"
              onClick={() => {
                void onRetry()
              }}
              disabled={retrying}
            >
              Retry
            </button>
          ) : null}
          {retryError !== null ? (
            <p className="inbox-error" role="alert">
              {retryError}
            </p>
          ) : null}
        </>
      ) : null}
    </section>
  )
}
