import { render, screen, fireEvent } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CreatedItem } from '../api/client.ts'
import { UPLOAD_MAX_BYTES, URL_MAX_LENGTH } from '../lib/uploadRules.ts'
import { InboxPage } from '../pages/InboxPage.tsx'
import { Dropzone } from './Dropzone.tsx'

const FILE_ACCEPT =
  'application/pdf,image/jpeg,image/png,image/webp,image/gif,audio/mpeg,audio/wav,audio/x-wav,audio/mp4,audio/webm,video/webm,audio/ogg,audio/aac,audio/x-m4a'

const createdPdf: CreatedItem = {
  id: 'abc',
  type: 'pdf',
  status: 'pending',
  created_at: '2026-12-16T12:00:00+00:00',
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function stubFetch(status: number, body: unknown) {
  const fetchMock = vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >(async () => jsonResponse(status, body))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function dropzoneRegion(): HTMLElement {
  return screen.getByRole('region', { name: 'File dropzone' })
}

function dropFile(file: File) {
  fireEvent.drop(dropzoneRegion(), {
    dataTransfer: { files: [file] },
  })
}

function pickFile(file: File) {
  const input = screen.getByLabelText('Choose a file')
  fireEvent.change(input, { target: { files: [file] } })
}

function fileWithSize(name: string, type: string, size: number): File {
  const file = new File(['x'], name, { type })
  Object.defineProperty(file, 'size', { value: size })
  return file
}

function urlOfLength(length: number): string {
  const prefix = 'https://example.com/'
  return prefix + 'a'.repeat(length - prefix.length)
}

function submitLink(value: string) {
  fireEvent.change(screen.getByLabelText('Link'), { target: { value } })
  fireEvent.submit(screen.getByRole('form', { name: 'Add a link' }))
}

function requestOf(fetchMock: ReturnType<typeof stubFetch>): {
  url: string
  init?: RequestInit
} {
  const call = fetchMock.mock.calls[0]
  if (call === undefined) {
    throw new Error('fetch was not called')
  }
  const [url, init] = call
  return { url: String(url), init }
}

function formDataOf(fetchMock: ReturnType<typeof stubFetch>): FormData {
  const body = requestOf(fetchMock).init?.body
  if (!(body instanceof FormData)) {
    throw new Error('expected multipart FormData')
  }
  return body
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Inbox dropzone', () => {
  it('posts a dropped file as multipart and shows pending then success', async () => {
    let resolveFetch: (response: Response) => void = () => {}
    const fetchMock = vi.fn<
      (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
    >(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve
        }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const onCreated = vi.fn()
    render(<Dropzone onCreated={onCreated} />)

    const file = new File(['%PDF-1.4'], 'note.pdf', { type: 'application/pdf' })
    dropFile(file)

    expect(await screen.findByText('Uploading…')).toBeInTheDocument()
    expect(screen.getByLabelText('Choose a file')).toBeDisabled()
    expect(screen.getByLabelText('Link')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Add link' })).toBeDisabled()
    expect(onCreated).not.toHaveBeenCalled()

    const request = requestOf(fetchMock)
    expect(request.url).toBe('/api/items')
    expect(request.init?.method).toBe('POST')
    expect(formDataOf(fetchMock).get('file')).toBe(file)
    expect(formDataOf(fetchMock).get('url')).toBeNull()
    expect(new Headers(request.init?.headers).get('Content-Type')).toBeNull()

    resolveFetch(jsonResponse(202, { data: createdPdf }))

    expect(await screen.findByText('Added, processing…')).toBeInTheDocument()
    expect(screen.queryByText('Uploading…')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add link' })).toBeEnabled()
    expect(onCreated).toHaveBeenCalledTimes(1)
    expect(onCreated).toHaveBeenCalledWith(createdPdf)
  })

  it('posts a file chosen from the picker as multipart', async () => {
    const fetchMock = stubFetch(202, {
      data: { ...createdPdf, id: 4, type: 'image' },
    })
    render(<Dropzone />)

    expect(screen.getByLabelText('Choose a file')).toHaveAttribute(
      'accept',
      FILE_ACCEPT,
    )
    expect(UPLOAD_MAX_BYTES).toBe(20480 * 1024)
    expect(URL_MAX_LENGTH).toBe(2048)

    const image = new File(['png'], 'shot.png', { type: 'image/png' })
    pickFile(image)

    expect(await screen.findByText('Added, processing…')).toBeInTheDocument()
    expect(requestOf(fetchMock).url).toBe('/api/items')
    expect(requestOf(fetchMock).init?.method).toBe('POST')
    expect(formDataOf(fetchMock).get('file')).toBe(image)
    expect(formDataOf(fetchMock).get('url')).toBeNull()

    fetchMock.mockClear()
    fetchMock.mockImplementation(async () =>
      jsonResponse(202, { data: { ...createdPdf, id: 5, type: 'audio' } }),
    )
    const audio = new File(['audio'], 'note.mp3', { type: 'audio/mpeg' })
    pickFile(audio)

    expect(await screen.findByText('Added, processing…')).toBeInTheDocument()
    expect(formDataOf(fetchMock).get('file')).toBe(audio)
    expect(formDataOf(fetchMock).get('url')).toBeNull()
  })

  it('posts a link as multipart url', async () => {
    const created: CreatedItem = { ...createdPdf, id: 8, type: 'link' }
    const fetchMock = stubFetch(202, { data: created })
    const onCreated = vi.fn()
    render(<Dropzone onCreated={onCreated} />)

    submitLink('  https://example.com/article  ')

    expect(await screen.findByText('Added, processing…')).toBeInTheDocument()
    const request = requestOf(fetchMock)
    expect(request.url).toBe('/api/items')
    expect(request.init?.method).toBe('POST')
    expect(formDataOf(fetchMock).get('url')).toBe('https://example.com/article')
    expect(formDataOf(fetchMock).get('file')).toBeNull()
    expect(new Headers(request.init?.headers).get('Content-Type')).toBeNull()
    expect(screen.getByLabelText('Link')).toHaveValue('')
    expect(onCreated).toHaveBeenCalledWith(created)
  })

  it('rejects an unsupported file type without a request', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    render(<Dropzone />)
    const text = new File(['hello'], 'notes.txt', { type: 'text/plain' })

    dropFile(text)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Only PDF, JPEG, PNG, WebP, GIF, and supported audio files can be added.',
    )
    expect(fetchMock).not.toHaveBeenCalled()
    expect(screen.queryByText('Uploading…')).not.toBeInTheDocument()

    pickFile(text)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rejects a disallowed mime type without a request', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    render(<Dropzone />)

    dropFile(new File(['<svg></svg>'], 'icon.svg', { type: 'image/svg+xml' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Only PDF, JPEG, PNG, WebP, GIF, and supported audio files can be added.',
    )
    expect(fetchMock).not.toHaveBeenCalled()

    pickFile(new File(['flac'], 'song.flac', { type: 'audio/flac' }))
    expect(fetchMock).not.toHaveBeenCalled()
    expect(screen.queryByText('Uploading…')).not.toBeInTheDocument()
  })

  it('rejects a file larger than 20480 KB without a request', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    render(<Dropzone />)

    const file = fileWithSize(
      'huge.pdf',
      'application/pdf',
      UPLOAD_MAX_BYTES + 1,
    )
    expect(file.size).toBe(UPLOAD_MAX_BYTES + 1)
    dropFile(file)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This file is larger than 20480 KB.',
    )
    expect(fetchMock).not.toHaveBeenCalled()
    expect(screen.queryByText('Uploading…')).not.toBeInTheDocument()
  })

  it('accepts a file at the 20480 KB limit', async () => {
    const fetchMock = stubFetch(202, { data: createdPdf })
    render(<Dropzone />)

    const file = fileWithSize('limit.pdf', 'application/pdf', UPLOAD_MAX_BYTES)
    expect(file.size).toBe(UPLOAD_MAX_BYTES)
    pickFile(file)

    expect(await screen.findByText('Added, processing…')).toBeInTheDocument()
    expect(formDataOf(fetchMock).get('file')).toBe(file)
    expect(formDataOf(fetchMock).get('url')).toBeNull()
  })

  it('rejects a link longer than 2048 characters without a request', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    render(<Dropzone />)

    const tooLong = urlOfLength(URL_MAX_LENGTH + 1)
    expect(tooLong.length).toBe(2049)
    submitLink(tooLong)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The link must be 2048 characters or fewer.',
    )
    expect(fetchMock).not.toHaveBeenCalled()
    expect(screen.queryByText('Uploading…')).not.toBeInTheDocument()
  })

  it('accepts a link of exactly 2048 characters', async () => {
    const fetchMock = stubFetch(202, {
      data: { ...createdPdf, type: 'link' },
    })
    render(<Dropzone />)

    const atLimit = urlOfLength(URL_MAX_LENGTH)
    expect(atLimit.length).toBe(2048)
    submitLink(atLimit)

    expect(await screen.findByText('Added, processing…')).toBeInTheDocument()
    expect(formDataOf(fetchMock).get('url')).toBe(atLimit)
  })

  it('rejects an invalid link without a request', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    render(<Dropzone />)

    submitLink('not a url')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Enter a valid http or https URL.',
    )
    expect(fetchMock).not.toHaveBeenCalled()

    submitLink('ftp://example.com/file')
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Enter a valid http or https URL.',
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('shows the first 422 field error', async () => {
    stubFetch(422, {
      message: 'The given data was invalid.',
      errors: { url: ['The url must be a valid URL.'] },
    })
    const onCreated = vi.fn()
    render(<Dropzone onCreated={onCreated} />)

    submitLink('https://example.com/bad')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The url must be a valid URL.',
    )
    expect(screen.getByRole('alert')).not.toHaveTextContent(
      'The given data was invalid.',
    )
    expect(screen.queryByText('Added, processing…')).not.toBeInTheDocument()
    expect(onCreated).not.toHaveBeenCalled()
  })

  it('shows the 422 message when there are no field errors', async () => {
    stubFetch(422, { message: 'The url field is required.' })
    render(<Dropzone />)

    submitLink('https://example.com/missing')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The url field is required.',
    )
  })

  it('shows the message from a non-422 error', async () => {
    stubFetch(500, { message: 'Server error' })
    render(<Dropzone />)

    submitLink('https://example.com/down')

    expect(await screen.findByRole('alert')).toHaveTextContent('Server error')
    expect(screen.queryByText('Uploading…')).not.toBeInTheDocument()
    expect(screen.queryByText('Added, processing…')).not.toBeInTheDocument()
  })

  it('ignores a drop that has no file', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    render(<Dropzone />)

    fireEvent.drop(dropzoneRegion(), { dataTransfer: { files: [] } })

    expect(fetchMock).not.toHaveBeenCalled()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('renders the dropzone on the inbox page and forwards created items', async () => {
    const created: CreatedItem = { ...createdPdf, type: 'link' }
    const emptyList = {
      data: [],
      meta: {
        current_page: 1,
        from: null,
        last_page: 1,
        path: '/api/items',
        per_page: 15,
        to: null,
        total: 0,
      },
      links: { first: null, last: null, prev: null, next: null },
    }
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        if ((init?.method ?? 'GET') === 'POST') {
          return jsonResponse(202, { data: created })
        }
        return jsonResponse(200, emptyList)
      }),
    )
    const onCreated = vi.fn()
    render(<InboxPage onCreated={onCreated} />)

    expect(screen.getByRole('heading', { name: 'Inbox' })).toBeInTheDocument()
    expect(screen.getByLabelText('Choose a file')).toBeInTheDocument()
    expect(screen.getByLabelText('Link')).toBeInTheDocument()
    expect(screen.queryByLabelText(/note/i)).not.toBeInTheDocument()
    expect(
      screen.queryByRole('textbox', { name: /text/i }),
    ).not.toBeInTheDocument()

    submitLink('https://example.com/from-page')

    expect(await screen.findByText('Added, processing…')).toBeInTheDocument()
    expect(onCreated).toHaveBeenCalledWith(created)
  })
})
