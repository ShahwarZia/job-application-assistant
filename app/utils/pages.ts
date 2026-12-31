export const PAGES = [
  { to: '/', label: 'Home', icon: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z' },
  { to: '/jobs', label: 'Jobs', icon: 'M5 7h14a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9a2 2 0 012-2zM8 7V4h8v3M3 13h18' },
  { to: '/letters', label: 'Letters', icon: 'M5 3h10l4 4v14H5zM9 12h6M9 16h6' },
  { to: '/data', label: 'My data', icon: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4.500 3.500-7 8-7s8 2.500 8 7' },
] as const

/** "Letters" is also open while you review one of them. */
export const isOpen = (page: string, path: string) =>
  path === page || (page !== '/' && path.startsWith(`${page}/`))

/** One letter, and not the list of all. `path` can have a query. */
export const isLetterPage = (path: unknown) => typeof path === 'string' && path.startsWith('/letters/')

/** The entry in the menu that a path belongs to. */
export const pageOf = (path: string) => PAGES.find(({ to }) => isOpen(to, path.split('?')[0]!)) ?? PAGES[0]
