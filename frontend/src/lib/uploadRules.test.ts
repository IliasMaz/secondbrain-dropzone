import { describe, expect, it } from 'vitest'
import {
  FILE_MIME_TYPES,
  UPLOAD_MAX_BYTES,
  fileRejection,
} from './uploadRules.ts'

describe('fileRejection', () => {
  it('accepts video/webm and rejects it when the file is over 20480 KB', () => {
    expect(FILE_MIME_TYPES).toContain('video/webm')

    const file = new File(['webm'], 'note.webm', { type: 'video/webm' })
    expect(fileRejection(file)).toBeNull()

    const oversized = new File(['webm'], 'note.webm', { type: 'video/webm' })
    Object.defineProperty(oversized, 'size', { value: UPLOAD_MAX_BYTES + 1 })
    expect(fileRejection(oversized)).toBe('This file is larger than 20480 KB.')
  })
})
