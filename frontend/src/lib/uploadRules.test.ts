import { describe, expect, it } from 'vitest'
import {
  FILE_ACCEPT,
  FILE_MIME_TYPES,
  UPLOAD_MAX_BYTES,
  fileRejection,
} from './uploadRules.ts'

describe('fileRejection', () => {
  it('accepts video/webm and rejects it when the file is over 20480 KB', () => {
    const audioWebm = FILE_MIME_TYPES.indexOf('audio/webm')
    expect(FILE_MIME_TYPES[audioWebm + 1]).toBe('video/webm')
    expect(FILE_ACCEPT).toContain('audio/webm,video/webm')

    const file = new File(['webm'], 'note.webm', { type: 'video/webm' })
    expect(fileRejection(file)).toBeNull()

    const oversized = new File(['webm'], 'note.webm', { type: 'video/webm' })
    Object.defineProperty(oversized, 'size', { value: UPLOAD_MAX_BYTES + 1 })
    expect(oversized.size).toBe(UPLOAD_MAX_BYTES + 1)
    expect(fileRejection(oversized)).toBe('This file is larger than 20480 KB.')
  })
})
