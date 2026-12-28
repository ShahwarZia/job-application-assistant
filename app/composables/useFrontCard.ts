/**
 * The card in front in one column. It is kept for the whole app, so it is still the same one
 * after you have looked into another column or on another page.
 */
export function useFrontCard(step: StepKey, ids: () => string[]) {
  const kept = useState<Partial<Record<StepKey, KeptCard>>>('front-cards', () => ({}))
  const front = computed(() => frontOf(ids(), kept.value[step]))
  const choose = (id: string) => { kept.value[step] = { id, order: ids() } }
  return { front, choose }
}

/** The letter in front in one of the three columns with letters. */
export function useFrontLetter(step: Exclude<StepKey, 'found'>) {
  const { columns } = useBoard()
  const cards = computed(() => columns.value[step].map(toCard))
  const { front } = useFrontCard(step, () => cards.value.map(card => card.id))
  return { cards, card: computed(() => cards.value.find(card => card.id === front.value)) }
}
