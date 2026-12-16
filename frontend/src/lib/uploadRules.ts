/**
 * Allowed upload MIME types. Must match
 * App\Http\Requests\StoreItemRequest::FILE_MIME_TYPES.
 */
export const FILE_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'audio/mpeg',
  'audio/wav',
  'audio/x-wav',
  'audio/mp4',
  'audio/webm',
  'video/webm',
  'audio/ogg',
  'audio/aac',
  'audio/x-m4a',
] as const

export const FILE_ACCEPT = FILE_MIME_TYPES.join(',')

/**
 * Mirrors the backend default UPLOAD_MAX_KILOBYTES.
 * Laravel's file max rule is kilobytes and inclusive.
 */
export const UPLOAD_MAX_KILOBYTES = 20480

export const UPLOAD_MAX_BYTES = UPLOAD_MAX_KILOBYTES * 1024

/** Mirrors the backend `url` rule `max:2048` (inclusive). */
export const URL_MAX_LENGTH = 2048

const ALLOWED_MIME_TYPES = new Set<string>(FILE_MIME_TYPES)

export function fileRejection(file: File): string | null {
  if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    return 'Only PDF, JPEG, PNG, WebP, GIF, and supported audio files can be added.'
  }
  if (file.size > UPLOAD_MAX_BYTES) {
    return 'This file is larger than 20480 KB.'
  }
  return null
}

export function urlRejection(value: string): string | null {
  if (!isHttpUrl(value)) {
    return 'Enter a valid http or https URL.'
  }
  if (value.length > URL_MAX_LENGTH) {
    return 'The link must be 2048 characters or fewer.'
  }
  return null
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return (
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      url.hostname !== ''
    )
  } catch {
    return false
  }
}
