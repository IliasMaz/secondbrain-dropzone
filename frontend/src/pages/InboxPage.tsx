import { useState } from 'react'
import type { CreatedItem } from '../api/client.ts'
import { Dropzone } from '../inbox/Dropzone.tsx'
import { InboxList } from '../inbox/InboxList.tsx'

export function InboxPage({
  onCreated,
}: {
  onCreated?: (item: CreatedItem) => void
}) {
  const [refreshKey, setRefreshKey] = useState(0)

  return (
    <section>
      <h1>Inbox</h1>
      <Dropzone
        onCreated={(item) => {
          onCreated?.(item)
          setRefreshKey((key) => key + 1)
        }}
      />
      <InboxList refreshKey={refreshKey} />
    </section>
  )
}
