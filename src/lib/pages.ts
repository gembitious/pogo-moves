// The site's pages under /[lang] (every one is in the sitemap) and the navigation
// over them. The two move charts are separate pages (own URL, title, canonical)
// but share one nav item; the chart page itself switches between them.
import { stripLocale } from './i18n'

// `key` doubles as the dictionary key of the page's title (dict.nav[key]).
export const PAGES = [
  { key: 'fast', path: '/fast' },
  { key: 'charged', path: '' }, // the locale index
  { key: 'move', path: '/move' },
  { key: 'pokemon', path: '/pokemon' },
  { key: 'team', path: '/team' },
  { key: 'type', path: '/type' },
] as const

export type PageKey = (typeof PAGES)[number]['key']

// Navigation items, in order. `key` is the label's dictionary key (dict.menu[key]),
// `path` where the item links, `pages` the pages it stands for.
export const NAV = [
  { key: 'charts', path: '', pages: ['charged', 'fast'] },
  { key: 'move', path: '/move', pages: ['move'] },
  { key: 'pokemon', path: '/pokemon', pages: ['pokemon'] },
  { key: 'team', path: '/team', pages: ['team'] },
  { key: 'type', path: '/type', pages: ['type'] },
] as const satisfies readonly { key: string; path: string; pages: readonly PageKey[] }[]

export type NavKey = (typeof NAV)[number]['key']

// Which page a URL path belongs to. Built pages are served with a trailing slash
// ('/ko/fast/') while the dev server omits it, so both forms must match.
export function pageOf(pathname: string): PageKey {
  const rest = stripLocale(pathname).replace(/\/$/, '')
  return PAGES.find((p) => p.path === rest)?.key ?? 'charged'
}

// The nav item that is "here" for a URL path.
export function navOf(pathname: string): NavKey {
  const page = pageOf(pathname)
  return NAV.find((n) => (n.pages as readonly PageKey[]).includes(page))!.key
}
