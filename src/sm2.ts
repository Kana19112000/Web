import type { Card, CardState } from './storage'

export function sm2Update(state: CardState, quality: number): CardState {
  const q = Math.max(0, Math.min(5, quality))
  let ef = state.easiness ?? 2.5
  ef = ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
  ef = Math.max(1.3, ef)

  let repetition = state.repetition || 0
  let interval = state.interval || 1

  if (q < 3) {
    repetition = 0
    interval = 1
  } else {
    repetition += 1
    if (repetition === 1) interval = 1
    else if (repetition === 2) interval = 6
    else interval = Math.round(interval * ef)
  }

  const nextReview = Date.now() + interval * 24 * 60 * 60 * 1000
  return { repetition, interval, easiness: ef, nextReview }
}
