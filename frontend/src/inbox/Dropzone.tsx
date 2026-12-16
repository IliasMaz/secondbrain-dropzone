import {
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from 'react'
import {
  ApiError,
  createItem,
  type CreatedItem,
  type CreateItemInput,
} from '../api/client.ts'

const FILE_ACCEPT = 'application/pdf,image/*,audio/*'

export interface DropzoneProps {
  /** Called after a successful create so a later list can refresh. */
  onCreated?: (item: CreatedItem) => void
}

export function Dropzone({ onCreated }: DropzoneProps) {
  const [url, setUrl] = useState('')
  const [pending, setPending] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const pendingRef = useRef(false)
  const dragDepth = useRef(0)

  async function submit(input: CreateItemInput) {
    if (pendingRef.current) {
      return
    }
    pendingRef.current = true
    setPending(true)
    setError(null)
    setSuccess(false)

    let created: CreatedItem
    try {
      created = await createItem(input)
    } catch (caught) {
      setError(submissionError(caught))
      return
    } finally {
      pendingRef.current = false
      setPending(false)
    }

    setSuccess(true)
    if ('url' in input) {
      setUrl('')
    }
    onCreated?.(created)
  }

  function submitFile(file: File) {
    if (!isAcceptedFile(file)) {
      setSuccess(false)
      setError('Only PDF, image, and audio files can be added.')
      return
    }
    void submit({ file })
  }

  function onFilePicked(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file === undefined || pendingRef.current) {
      return
    }
    submitFile(file)
  }

  function onDragEnter(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    dragDepth.current += 1
    if (!pendingRef.current) {
      setDragOver(true)
    }
  }

  function onDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    if (event.dataTransfer !== null) {
      event.dataTransfer.dropEffect = pendingRef.current ? 'none' : 'copy'
    }
  }

  function onDragLeave() {
    dragDepth.current = Math.max(0, dragDepth.current - 1)
    if (dragDepth.current === 0) {
      setDragOver(false)
    }
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    dragDepth.current = 0
    setDragOver(false)
    if (pendingRef.current) {
      return
    }
    const file = event.dataTransfer?.files[0]
    if (file === undefined) {
      return
    }
    submitFile(file)
  }

  function onSubmitUrl(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pendingRef.current) {
      return
    }
    const trimmed = url.trim()
    if (!isHttpUrl(trimmed)) {
      setSuccess(false)
      setError('Enter a valid http or https URL.')
      return
    }
    void submit({ url: trimmed })
  }

  return (
    <div className="inbox-capture">
      <div
        className={dragOver ? 'dropzone drag-over' : 'dropzone'}
        role="region"
        aria-label="File dropzone"
        aria-busy={pending}
        onDragEnter={onDragEnter}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
      >
        <p id="dropzone-hint">Drop a PDF, image, or audio file here.</p>
        <div className="file-field">
          <label htmlFor="inbox-file">Choose a file</label>
          <input
            id="inbox-file"
            type="file"
            accept={FILE_ACCEPT}
            aria-describedby="dropzone-hint"
            disabled={pending}
            onChange={onFilePicked}
          />
        </div>
      </div>

      <form
        className="link-form"
        aria-label="Add a link"
        onSubmit={onSubmitUrl}
        noValidate
      >
        <label htmlFor="inbox-url">Link</label>
        <input
          id="inbox-url"
          name="url"
          type="text"
          inputMode="url"
          placeholder="https://example.com"
          value={url}
          onChange={(event) => {
            setUrl(event.target.value)
          }}
          disabled={pending}
          autoComplete="off"
        />
        <button type="submit" disabled={pending}>
          Add link
        </button>
      </form>

      {pending ? (
        <p className="inbox-status" role="status">
          Uploading…
        </p>
      ) : null}
      {success && !pending ? (
        <p className="inbox-status" role="status">
          Added, processing…
        </p>
      ) : null}
      {error !== null ? (
        <p className="inbox-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}

function isAcceptedFile(file: File): boolean {
  const type = file.type.toLowerCase()
  return (
    type === 'application/pdf' ||
    type.startsWith('image/') ||
    type.startsWith('audio/')
  )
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

function submissionError(error: unknown): string {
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
