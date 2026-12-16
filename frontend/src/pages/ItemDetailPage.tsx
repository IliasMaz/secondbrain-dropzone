import { useParams } from 'react-router'

export function ItemDetailPage() {
  const { id } = useParams()

  return (
    <section>
      <h1>Item</h1>
      <p>Item {id}</p>
    </section>
  )
}
