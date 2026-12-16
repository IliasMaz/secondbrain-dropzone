import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  ApiError,
  categoryLabel,
  searchItems,
  type Item,
  type SearchHit,
} from '../api/client.ts'

const MAX_QUERY_LENGTH = 2000

const EMPTY_QUERY_MESSAGE = 'Enter a search query.'
const LONG_QUERY_MESSAGE = 'Use 2000 characters or fewer.'
const EMPTY_RESULTS_MESSAGE = 'No matching items.'
const LOADING_MESSAGE = 'Searching...'
const UNTITLED = 'Untitled'
const UNCATEGORIZED = 'Uncategorized'
const NO_SUMMARY = 'No summary'

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

function resultTitle(item: Item): string {
  const title = item.title?.trim() ?? ''
  if (title !== '') {
    return title
  }
  const url = item.source_url?.trim() ?? ''
  if (url !== '') {
    return url
  }
  return UNTITLED
}

function categoryText(slug: Item['category']): string {
  if (slug === null || slug.trim() === '') {
    return UNCATEGORIZED
  }
  return categoryLabel(slug)
}

function summaryText(summary: string | null): string {
  const text = summary?.trim() ?? ''
  return text === '' ? NO_SUMMARY : text
}

function formatItemDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return iso
  }
  return dateFormatter.format(date)
}

function messageFor(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return 'Search failed.'
  }
  if (error.status === 422 && error.fieldErrors !== undefined) {
    for (const messages of Object.values(error.fieldErrors)) {
      const first = messages.find((message) => message !== '')
      if (first !== undefined) {
        return first
      }
    }
  }
  return error.message
}

interface Failure {
  query: string
  message: string
}

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const urlQuery = searchParams.get('q') ?? ''
  const [draft, setDraft] = useState(urlQuery)
  const [seenQuery, setSeenQuery] = useState(urlQuery)
  const [submitError, setSubmitError] = useState<string | null>(null)

  if (seenQuery !== urlQuery) {
    setSeenQuery(urlQuery)
    setDraft(urlQuery)
    setSubmitError(null)
  }

  const trimmed = urlQuery.trim()
  const urlTooLong = trimmed.length > MAX_QUERY_LENGTH
  const activeQuery = trimmed !== '' && !urlTooLong ? trimmed : null

  const [hits, setHits] = useState<SearchHit[] | null>(null)
  const [hitsQuery, setHitsQuery] = useState<string | null>(null)
  const [failure, setFailure] = useState<Failure | null>(null)
  const [submitCount, setSubmitCount] = useState(0)

  useEffect(() => {
    if (activeQuery === null) {
      return
    }

    let ignore = false

    void searchItems({ q: activeQuery, limit: 20 })
      .then((next) => {
        if (ignore) {
          return
        }
        setHits(next)
        setHitsQuery(activeQuery)
        setFailure(null)
      })
      .catch((caught: unknown) => {
        if (ignore) {
          return
        }
        setHits(null)
        setHitsQuery(activeQuery)
        setFailure({ query: activeQuery, message: messageFor(caught) })
      })

    return () => {
      ignore = true
    }
  }, [activeQuery, submitCount])

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const q = draft.trim()
    if (q === '') {
      setSubmitError(EMPTY_QUERY_MESSAGE)
      return
    }
    if (q.length > MAX_QUERY_LENGTH) {
      setSubmitError(LONG_QUERY_MESSAGE)
      return
    }
    setDraft(q)
    setSubmitError(null)
    setSearchParams({ q })
    setSubmitCount((count) => count + 1)
  }

  const requestError =
    failure !== null && failure.query === activeQuery ? failure.message : null
  const loading =
    activeQuery !== null &&
    hitsQuery !== activeQuery &&
    (failure === null || failure.query !== activeQuery)
  const error =
    submitError ?? (urlTooLong ? LONG_QUERY_MESSAGE : null) ?? requestError
  const visibleHits = hits !== null && hitsQuery === activeQuery ? hits : null
  const showEmpty =
    !loading &&
    error === null &&
    visibleHits !== null &&
    visibleHits.length === 0

  return (
    <section>
      <h1>Search</h1>
      <form role="search" onSubmit={onSubmit}>
        <label htmlFor="search-query">Search</label>
        <div className="search-form">
          <input
            id="search-query"
            name="q"
            type="search"
            value={draft}
            maxLength={MAX_QUERY_LENGTH}
            onChange={(event) => {
              setDraft(event.target.value)
            }}
          />
          <button type="submit" disabled={loading}>
            Search
          </button>
        </div>
      </form>
      {loading ? <p role="status">{LOADING_MESSAGE}</p> : null}
      {error !== null ? (
        <p className="search-message error" role="alert">
          {error}
        </p>
      ) : null}
      {showEmpty ? <p role="status">{EMPTY_RESULTS_MESSAGE}</p> : null}
      {visibleHits !== null && visibleHits.length > 0 ? (
        <ol className="search-results">
          {visibleHits.map((hit) => {
            const { item } = hit
            return (
              <li key={String(item.id)} className="search-result">
                <h2>
                  <Link to={`/items/${encodeURIComponent(String(item.id))}`}>
                    {resultTitle(item)}
                  </Link>
                </h2>
                <p className="search-meta">
                  <span>{categoryText(item.category)}</span>
                  {' · '}
                  <time dateTime={item.created_at}>
                    {formatItemDate(item.created_at)}
                  </time>
                </p>
                <p className="search-summary">{summaryText(item.summary)}</p>
              </li>
            )
          })}
        </ol>
      ) : null}
    </section>
  )
}
