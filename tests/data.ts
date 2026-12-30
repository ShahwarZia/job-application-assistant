import type { Locator, Page } from '@playwright/test'
import type { Career, Contact, DraftProfile, NewFact, Profile, SavedFact } from '../app/types'

/** The fictional person of the demo. */
export const ERIKA: Contact = { name: 'Erika Mustermann', street: 'Musterweg 12', city: '10115 Berlin', email: 'erika.mustermann@example.com', phone: '030 23125042' }

export const PROFILE: Profile = {
  version: 1, search_terms: ['Frontend Entwickler', 'Softwareentwickler', 'Webentwickler'], city: 'Berlin', radius_km: 25,
  skills: ['Vue 3', 'TypeScript', 'HTML', 'CSS', 'Node.js', 'PostgreSQL', 'Playwright', 'Python', 'Git'],
  roles: [{ title: 'Softwareentwicklerin', start_year: 2021, end_year: 2026 }], education: ['B.Sc. Medieninformatik'],
  languages: [{ language: 'Deutsch', level: 'Muttersprache' }, { language: 'Englisch', level: 'B2' }],
}

export const CAREER: Career = {
  stations: [
    {
      kind: 'work', title: 'Softwareentwicklerin', place: 'Muster Praxissoftware GmbH', time: '03/2021 – 06/2026',
      lines: ['Kalender für Arztpraxen (Vue 3, TypeScript)', 'Suche nach Patienten (PostgreSQL)', 'Automatische Tests im Browser (Playwright)', 'Einarbeitung von zwei Werkstudenten'],
    },
    { kind: 'education', title: 'B.Sc. Medieninformatik', place: 'Muster Hochschule Berlin', time: '10/2017 – 02/2021', lines: ['Bachelorarbeit: Formulare im Internet für Menschen mit einer Sehschwäche'] },
    { kind: 'own_project', title: 'Rechnungsleser', place: '', time: '', lines: ['Liest Rechnungen als PDF und schreibt die Beträge in eine Tabelle (Python)'] },
    { kind: 'own_project', title: 'Rezepte-App', place: '', time: '', lines: ['Rechnet Rezepte auf die Zahl der Personen um (Vue 3, TypeScript)'] },
  ],
}

/** Both files as the API keeps them. Change the result, as another window would do it. `fails` is a file that can't be saved. */
export async function answerData(page: Page, start: { profile: Profile | null, career: Career | null }) {
  const data = { ...structuredClone(start), fails: '' }
  for (const name of ['profile', 'career'] as const) {
    await page.route(`**/api/${name}`, (route) => {
      if (route.request().method() === 'PUT') {
        if (data.fails === name) return route.fulfill({ status: 500, json: { detail: `your ${name} can't be saved, the terminal says why` } })
        data[name] = route.request().postDataJSON()
      }
      return data[name] ? route.fulfill({ json: data[name] }) : route.fulfill({ status: 409, json: { detail: `there is no ${name} yet` } })
    })
  }
  return data
}

/** The facts as the API keeps them, and the career. `sent` holds what the page has saved, and `refusal` is the reason if nothing can be saved. */
export async function answerFacts(page: Page, facts: SavedFact[], career: Career | null) {
  const server = { facts, refusal: '', sent: [] as NewFact[] }
  await page.route('**/api/career', route => career ? route.fulfill({ json: career }) : route.fulfill({ status: 409, json: { detail: 'there is no career yet' } }))
  await page.route('**/api/facts{,/*}', (route) => {
    const id = new URL(route.request().url()).pathname.split('/')[3]
    const method = route.request().method()
    if (method === 'GET') return route.fulfill({ json: server.facts })
    if (id && !server.facts.some(fact => fact.id === id)) return route.fulfill({ status: 404, json: { detail: 'there is no such fact any more, load your facts again' } })
    if (server.refusal) return route.fulfill({ status: 409, json: { detail: server.refusal } })
    if (method === 'DELETE') {
      server.facts = server.facts.filter(fact => fact.id !== id)
      return route.fulfill({ status: 204 })
    }
    const { text, place }: NewFact = route.request().postDataJSON()
    server.sent.push({ text, place })
    const saved = { id: id ?? 'F20', text: text.split(/\s+/).filter(Boolean).join(' '), place }
    server.facts = id ? server.facts.map(fact => fact.id === id ? saved : fact) : [...server.facts, saved]
    return route.fulfill({ json: saved })
  })
  return server
}

/** Drags with the mouse, to the left edge of `to`. `dragTo()` lets go at once, and a hand never does. */
export async function drag(page: Page, from: Locator, to: Locator) {
  const [start, end] = [(await from.boundingBox())!, (await to.boundingBox())!]
  await page.mouse.move(start.x + 15, start.y + 20)
  await page.mouse.down()
  await page.mouse.move(end.x + 5, end.y + 20, { steps: 10 })
  await page.waitForTimeout(300)
  await page.mouse.move(end.x + 4, end.y + 20)
  await page.mouse.up()
}

const nothing = () => ({ search_terms: [], skills: [], roles: [], education: [], languages: [] })

/** What the AI answers. All that you leave out has nothing new. */
export const draftOf = (parts: Partial<Omit<DraftProfile, 'new' | 'gone'>> & { new?: Partial<DraftProfile['new']>, gone?: Partial<DraftProfile['gone']> } = {}): DraftProfile => ({
  profile: PROFILE, left_out: [], career: null, ...parts, new: { ...nothing(), ...parts.new }, gone: { ...nothing(), ...parts.gone },
})
