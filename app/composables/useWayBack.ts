/** The page that you have opened the letter from. */
const useOrigin = () => useState('way-back', () => '/')

/**
 * Where "back" leads from a letter: the page that you have come from. It stays the same if you go
 * on to the next letter from here. Without one, for example after a reload in the second letter, it
 * is Home.
 */
export function useWayBack() {
  const origin = useOrigin()
  const before = useRouter().options.history.state.back
  if (typeof before === 'string' && !isLetterPage(before)) origin.value = before
  return { to: origin.value, label: pageOf(origin.value).label }
}

/**
 * Whether you come back from a letter to the page that you have opened it from. Then this page shows
 * the same as before. `forward` counts first: it is only there after the Back button of the browser,
 * and then `back` is the page before this one.
 */
export function isBackFromLetter() {
  const { currentRoute, options } = useRouter()
  const { back, forward } = options.history.state
  return isLetterPage(forward ?? back) && pageOf(useOrigin().value) === pageOf(currentRoute.value.path)
}
