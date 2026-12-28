/** The card that you had in front, and the order of all cards at that time. */
export interface KeptCard { id: string, order: string[] }

/** The card in front. If yours has left the column, the one behind it takes its place. */
export function frontOf(ids: string[], kept?: KeptCard): string | undefined {
  if (!kept) return ids[0]
  const at = kept.order.indexOf(kept.id)
  const fromYours = [kept.id, ...kept.order.slice(at + 1), ...kept.order.slice(0, Math.max(at, 0))]
  return fromYours.find(id => ids.includes(id)) ?? ids[0]
}

/**
 * The cards to show: the front one, those behind it, and at the end the one before it. So
 * the cards are a ring. Their order never changes, only where it starts.
 */
export function visibleCards(ids: string[], front: string | undefined, max: number): string[] {
  const at = Math.max(ids.indexOf(front ?? ''), 0)
  const ring = [...ids.slice(at), ...ids.slice(0, at)]
  return ring.length > max ? [...ring.slice(0, max - 1), ring.at(-1)!] : ring
}
