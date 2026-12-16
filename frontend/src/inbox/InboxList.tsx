import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from 'react'
import { Link } from 'react-router'
import {
  CATEGORIES,
  listItems,
  retryItem,
  type Item,
  type ItemId,
  type Paginated,
} from '../api/client.ts'
import { CategoryValue, StatusBadge, TagLine } from './ItemFields.tsx'
import {
  apiErrorMessage,
  displayText,
  isInProgress,
  itemLabel,
} from './itemDisplay.ts'
import { usePollWhile } from './usePollWhile.ts'

interface ListSnapshot {
  key: string
  result: Paginated<Item> | null
  error: string | null
}

export function InboxList({ refreshKey }: { refreshKey: number }) {
  const [page, setPage] = useState(1)
  const [category, setCategory] = useState('')
  const [snapshot, setSnapshot] = useState<ListSnapshot | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [retryingId, setRetryingId] = useState<ItemId | null>(null)
  const requestId = useRef(0)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const queryKey = `${page}|${category}`
  const visible = snapshot?.key === queryKey ? snapshot : null

  const load = useCallback(async () => {
    const key = `${page}|${category}`
    const request = ++requestId.current
    try {
      const result = await listItems({
        page,
        category: category === '' ? undefined : category,
      })
      if (!mounted.current || requestId.current !== request) {
        return
      }
      setSnapshot({ key, result, error: null })
    } catch (caught) {
      if (!mounted.current || requestId.current !== request) {
        return
      }
      setSnapshot((current) => ({
        key,
        result: current?.key === key ? current.result : null,
        error: apiErrorMessage(caught),
      }))
    }
  }, [page, category])

  useEffect(() => {
    // Fetch on the next turn so the list update is not a setState inside the effect.
    const timer = window.setTimeout(() => {
      void load()
    }, 0)
    return () => {
      window.clearTimeout(timer)
    }
  }, [load, refreshKey])

  const poll = useCallback(() => {
    void load()
  }, [load])

  const items = visible?.result?.data ?? []
  usePollWhile(
    items.some((item) => isInProgress(item.status)),
    poll,
  )

  function onCategoryChange(event: ChangeEvent<HTMLSelectElement>) {
    setActionError(null)
    setPage(1)
    setCategory(event.target.value)
  }

  function showPage(nextPage: number) {
    setActionError(null)
    setPage(nextPage)
  }

  async function onRetry(id: ItemId) {
    setRetryingId(id)
    setActionError(null)
    try {
      await retryItem(id)
      await load()
    } catch (caught) {
      if (mounted.current) {
        setActionError(apiErrorMessage(caught))
      }
    } finally {
      if (mounted.current) {
        setRetryingId(null)
      }
    }
  }

  const result = visible?.result ?? null
  const loading = visible === null

  return (
    <section className="inbox-list" aria-busy={loading}>
      <div className="inbox-toolbar">
        <label htmlFor="inbox-category">Category</label>
        <select
          id="inbox-category"
          value={category}
          onChange={onCategoryChange}
        >
          <option value="">All</option>
          {CATEGORIES.map((entry) => (
            <option key={entry.slug} value={entry.slug}>
              {entry.label}
            </option>
          ))}
        </select>
      </div>

      {actionError !== null ? (
        <p className="inbox-error" role="alert">
          {actionError}
        </p>
      ) : null}
      {visible?.error !== null && visible?.error !== undefined ? (
        <p className="inbox-error" role="alert">
          {visible.error}
        </p>
      ) : null}
      {loading ? <p role="status">Loading…</p> : null}

      {result !== null && result.data.length === 0 ? (
        <p>No saved items.</p>
      ) : null}

      {result !== null && result.data.length > 0 ? (
        <ul className="item-list" aria-label="Saved items">
          {result.data.map((item) => (
            <ItemRow
              key={String(item.id)}
              item={item}
              retrying={retryingId === item.id}
              onRetry={(id) => {
                void onRetry(id)
              }}
            />
          ))}
        </ul>
      ) : null}

      {result !== null ? <ItemPager result={result} onPage={showPage} /> : null}
    </section>
  )
}

function ItemRow({
  item,
  retrying,
  onRetry,
}: {
  item: Item
  retrying: boolean
  onRetry: (id: ItemId) => void
}) {
  return (
    <li>
      <article className="item-card">
        <div className="item-card-header">
          <h2>
            <Link className="item-title" to={`/items/${String(item.id)}`}>
              {itemLabel(item)}
            </Link>
          </h2>
          <StatusBadge status={item.status} />
        </div>
        <p>Type: {item.type}</p>
        <p>
          Category: <CategoryValue category={item.category} />
        </p>
        <p className="item-summary">
          {displayText(item.summary, 'No summary yet')}
        </p>
        <TagLine tags={item.tags} />
        <time dateTime={item.created_at}>{item.created_at}</time>
        {item.status === 'failed' ? (
          <div>
            <button
              type="button"
              onClick={() => {
                onRetry(item.id)
              }}
              disabled={retrying}
            >
              Retry
            </button>
          </div>
        ) : null}
      </article>
    </li>
  )
}

function ItemPager({
  result,
  onPage,
}: {
  result: Paginated<Item>
  onPage: (page: number) => void
}) {
  const previous = hasPageLink(result.links.prev)
  const next = hasPageLink(result.links.next)
  if (!previous && !next) {
    return null
  }

  return (
    <nav className="pager" aria-label="Pagination">
      <button
        type="button"
        disabled={!previous}
        onClick={() => {
          onPage(Math.max(1, result.meta.current_page - 1))
        }}
      >
        Previous
      </button>
      <span>
        Page {result.meta.current_page} of {result.meta.last_page}
      </span>
      <button
        type="button"
        disabled={!next}
        onClick={() => {
          onPage(result.meta.current_page + 1)
        }}
      >
        Next
      </button>
    </nav>
  )
}

function hasPageLink(link: string | null): boolean {
  return link !== null && link !== ''
}
