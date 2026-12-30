import type { Contact, Profile } from '~/types'

/** Your saved profile, and your changes on the page My data, which count only after "Save". */
export function useMyData() {
  const saved = useState<Profile | null>('saved-profile', () => null)
  const mine = useState<Profile | null>('my-profile', () => null) // with your changes, also after a look at another page
  const contact = useState<Contact | null>('my-contact', () => null)
  const saving = useState('my-profile-saving', () => false)
  const { setup } = useSetup()

  const isChanged = computed(() => Boolean(saved.value && mine.value && hasChanges(saved.value, mine.value)))

  function undo() { mine.value = saved.value && JSON.parse(JSON.stringify(saved.value)) }

  /** The profile that is saved now. Your changes stay on top of it, or go with `keeps: false`. */
  function setSaved(profile: Profile | null, { keeps = true } = {}) {
    const changed = keeps && profile && saved.value && mine.value ? moveChanges(saved.value, mine.value, profile) : null
    saved.value = profile
    if (changed) mine.value = changed
    else undo()
  }

  /** Answers with the problem, or with '' if it works. Having no profile yet is no problem. */
  async function loadProfile(): Promise<string> {
    if (setup.value?.profile === 'missing') {
      setSaved(null)
      return ''
    }
    const { data, error, response } = await api.GET('/profile')
    if (data) setSaved(data)
    else if (response.status === 409) setSaved(null) // damaged. Without any answer, the old one stays.
    return data ? '' : problemOf(error)
  }

  async function loadContact() {
    const { data, response } = setup.value?.contact === 'missing' ? {} : await api.GET('/contact')
    if (data || !response || response.status === 409) contact.value = data ?? null
  }

  /** Answers with the problem, or with '' if it works. */
  async function save(): Promise<string> {
    if (saving.value) return ''
    saving.value = true
    const problem = await saveChanges()
    saving.value = false
    return problem
  }

  async function saveChanges() {
    const problem = await loadProfile() // another window can have saved something meanwhile
    if (problem || !mine.value) return problem
    const sent = JSON.stringify(mine.value)
    const { data, error } = await api.PUT('/profile', { body: mine.value })
    if (data) setSaved(data, { keeps: sent !== JSON.stringify(mine.value) }) // you can go on typing meanwhile
    return data ? '' : problemOf(error)
  }

  return { saved, mine, contact, saving, isChanged, undo, setSaved, loadProfile, loadContact, save }
}
