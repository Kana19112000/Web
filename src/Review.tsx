import { useEffect, useState } from 'react'
import { getDueCards, addCard, Card } from './storage'
import { sm2Update } from './sm2'

export default function Review() {
  const [queue, setQueue] = useState<Card[]>([])
  const [showDetail, setShowDetail] = useState(true)

  useEffect(() => {
    ;(async () => {
      const list = await getDueCards()
      setQueue(list)
    })()
  }, [])

  if (queue.length === 0) return <p>Không có thẻ đến hạn ôn.</p>
  const current = queue[0]

  async function grade(q: number) {
    const updated = { ...current, state: sm2Update(current.state, q) }
    await addCard(updated)
    setQueue(prev => prev.slice(1))
    setShowDetail(true)
  }

  return (
    <div style={{ maxWidth: 700, margin: '24px auto', padding: 16, border: '1px solid #eee', borderRadius: 8 }}>
      <small style={{ color: '#888' }}>{current.category} • {current.type.toUpperCase()}</small>
      <h2 style={{ marginTop: 4 }}>{current.title}</h2>

      {showDetail && <pre style={{ whiteSpace: 'pre-wrap' }}>{current.detail}</pre>}

      <button onClick={() => setShowDetail(s => !s)}>
        {showDetail ? 'Ẩn chi tiết' : 'Xem chi tiết'}
      </button>

      <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
        {[0,1,2,3,4,5].map(q => (
          <button key={q} onClick={() => grade(q)}>{q}</button>
        ))}
      </div>
    </div>
  )
}