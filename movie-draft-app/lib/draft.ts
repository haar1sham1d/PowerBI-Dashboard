export function generateSessionCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // no ambiguous chars (0/O, 1/I)
  let code = ''
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)]
  return code
}

// "Top 5" draft: one pick from each of 5 genre categories.
export const DRAFT_SLOTS: Record<string, number> = {
  DRAMA: 1,
  ACTION: 1,
  CRIME: 1,
  SCIFI: 1,
  COMEDY: 1,
}

export const CATEGORY_ORDER = ['DRAMA', 'ACTION', 'CRIME', 'SCIFI', 'COMEDY'] as const
export type Category = (typeof CATEGORY_ORDER)[number]

export const CATEGORY_LABELS: Record<Category, string> = {
  DRAMA: 'Drama',
  ACTION: 'Action & Adventure',
  CRIME: 'Crime & Thriller',
  SCIFI: 'Sci-Fi & Fantasy',
  COMEDY: 'Comedy',
}

export const CATEGORY_EMOJI: Record<Category, string> = {
  DRAMA: '🎭',
  ACTION: '💥',
  CRIME: '🕵️',
  SCIFI: '🚀',
  COMEDY: '😂',
}

export function totalSlotsPerPlayer(): number {
  return Object.values(DRAFT_SLOTS).reduce((a, b) => a + b, 0) // 5
}

// Bounce-back (snake) draft: round 0 goes order[0..n-1], round 1 reverses,
// round 2 goes forward again, etc. The person who picks last in a round
// picks first again in reverse before it flips back.
export function pickerForIndex(order: string[], pickIndex: number): string {
  const n = order.length
  const round = Math.floor(pickIndex / n)
  const posInRound = pickIndex % n
  const isReversed = round % 2 === 1
  return isReversed ? order[n - 1 - posInRound] : order[posInRound]
}
