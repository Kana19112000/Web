import { openDB } from 'idb'

const DB_NAME = 'water-memo'
const STORE = 'cards'

export async function db() {
  return openDB(DB_NAME, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id' })
        store.createIndex('nextReview', 'state.nextReview')
        store.createIndex('type', 'type') // 'read' | 'cloze'
        store.createIndex('category', 'category')
      }
    }
  })
}

export type CardState = {
  repetition: number
  interval: number
  easiness: number
  nextReview: number
}

export type Card = {
  id: string
  title: string
  detail: string
  type: 'read' | 'cloze'
  category: string
  state: CardState
}

export async function addCard(card: Card) {
  return (await db()).put(STORE, card)
}

export async function getDueCards() {
  const d = await db()
  const tx = d.transaction(STORE, 'readonly')
  const idx = tx.store.index('nextReview')
  const now = Date.now()
  const res: Card[] = []
  let cursor = await idx.openCursor()
  while (cursor) {
    if (cursor.value.state.nextReview <= now) res.push(cursor.value)
    cursor = await cursor.continue()
  }
  await tx.done
  return res
}