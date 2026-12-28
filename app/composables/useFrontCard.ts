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
