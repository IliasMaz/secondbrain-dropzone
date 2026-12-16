import type { CreatedItem } from '../api/client.ts'
import { Dropzone } from '../inbox/Dropzone.tsx'

export function InboxPage({
  onCreated,
}: {
  onCreated?: (item: CreatedItem) => void
}) {
  return (
    <section>
      <h1>Inbox</h1>
      <Dropzone onCreated={onCreated} />
      <p>Saved items will show up here.</p>
    </section>
  )
}
