import { categoryLabel, type Item } from '../api/client.ts'
import { CATEGORY_PLACEHOLDER, tagNames } from './itemDisplay.ts'

export function StatusBadge({ status }: { status: Item['status'] }) {
  return <span className={`status-badge status-${status}`}>{status}</span>
}

export function CategoryValue({ category }: { category: string | null }) {
  if (category === null || category.trim() === '') {
    return <span className="category-placeholder">{CATEGORY_PLACEHOLDER}</span>
  }
  return <span className="category-label">{categoryLabel(category)}</span>
}

export function TagLine({ tags }: { tags: string[] | undefined }) {
  const names = tagNames(tags)
  if (names.length === 0) {
    return null
  }
  return <p className="item-tags">Tags: {names.join(', ')}</p>
}
