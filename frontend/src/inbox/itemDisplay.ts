import { ApiError } from '../api/errors.ts'
import type { Item, ItemDetail } from '../api/types.ts'

export const CATEGORY_PLACEHOLDER = 'Not categorized yet'
export const UNTITLED_ITEM = 'Untitled'

/** First 422 field error, then `ApiError.message`. */
export function apiErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 422 && error.fieldErrors !== undefined) {
      for (const messages of Object.values(error.fieldErrors)) {
        const first = messages[0]
        if (first !== undefined && first !== '') {
          return first
        }
      }
    }
    if (error.message !== '') {
      return error.message
    }
  }
  return 'Something went wrong. Please try again.'
}

/** Title, then the original URL. ItemResource has no filename. */
export function itemLabel(item: Pick<Item, 'title' | 'source_url'>): string {
  const title = item.title?.trim() ?? ''
  if (title !== '') {
    return title
  }
  const url = item.source_url?.trim() ?? ''
  if (url !== '') {
    return url
  }
  return UNTITLED_ITEM
}

export function isInProgress(status: Item['status']): boolean {
  return status === 'pending' || status === 'processing'
}

export function displayText(
  value: string | null | undefined,
  fallback: string,
): string {
  const trimmed = value?.trim() ?? ''
  return trimmed === '' ? fallback : trimmed
}

export function tagNames(tags: string[] | undefined): string[] {
  if (tags === undefined) {
    return []
  }
  return tags.map((tag) => tag.trim()).filter((tag) => tag !== '')
}

/** http(s) URL safe to use as a link href. */
export function httpUrl(value: string | null): string | null {
  if (value === null) {
    return null
  }
  const trimmed = value.trim()
  if (trimmed === '') {
    return null
  }
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return null
    }
    return trimmed
  } catch {
    return null
  }
}

export function extractedText(item: ItemDetail): string {
  return displayText(item.content, 'No extracted text yet.')
}
