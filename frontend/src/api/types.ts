/** The six POC categories. `slug` is what the API stores and filters on. */
export const CATEGORIES = [
  { slug: 'technology', label: 'Technology' },
  { slug: 'recipes', label: 'Recipes' },
  { slug: 'movies-tv', label: 'Movies & TV' },
  { slug: 'ideas', label: 'Ideas' },
  { slug: 'work', label: 'Work' },
  { slug: 'personal', label: 'Personal' },
] as const

/**
 * Known slugs, plus any other string the API might return.
 * The extra union member keeps autocomplete for the six slugs.
 */
export type CategorySlug = (typeof CATEGORIES)[number]['slug'] | (string & {})

export function categoryLabel(slug: string): string {
  const known = CATEGORIES.find((category) => category.slug === slug)
  return known === undefined ? slug : known.label
}

/** Known item types. Any other string from the API is still accepted. */
export type ItemType = 'link' | 'image' | 'audio' | 'pdf' | (string & {})

export type ItemStatus = 'pending' | 'processing' | 'ready' | 'failed'

export type ItemId = string | number

export interface Item {
  id: ItemId
  type: ItemType
  status: ItemStatus
  title: string | null
  summary: string | null
  category: CategorySlug | null
  source_url: string | null
  error: string | null
  created_at: string
  /** Tag names from ItemResource, when the payload includes them. */
  tags?: string[]
}

/** Item detail may include extracted text or a transcript. */
export interface ItemDetail extends Item {
  content?: string | null
}

export interface CreatedItem {
  id: ItemId
  type: ItemType
  status: 'pending'
  created_at: string
}

export interface PaginationMeta {
  current_page: number
  from: number | null
  last_page: number
  path: string
  per_page: number
  to: number | null
  total: number
}

export interface PaginationLinks {
  first: string | null
  last: string | null
  prev: string | null
  next: string | null
}

/** Laravel length-aware paginator JSON. */
export interface Paginated<T> {
  data: T[]
  meta: PaginationMeta
  links: PaginationLinks
}

export type SearchMode = 'hybrid' | 'keyword' | 'vector'

export interface SearchHit {
  item: Item
  score: number
}

export type CreateItemInput = { url: string } | { file: Blob }
