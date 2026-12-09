// The site's pages under /[lang], in navigation order. `key` doubles as the
// dictionary key of the page's nav label (dict.nav[key]).
import { stripLocale } from './i18n'

export const PAGES = [
  { key: 'fast', path: '/fast' },
  { key: 'charged', path: '' }, // the locale index
  { key: 'move', path: '/move' },
  { key: 'pokemon', path: '/pokemon' },
  { key: 'team', path: '/team' },
  { key: 'type', path: '/type' },
] as const

export type PageKey = (typeof PAGES)[number]['key']

// Which page a URL path belongs to. Built pages are served with a trailing slash
// ('/ko/fast/') while the dev server omits it, so both forms must match.
export function pageOf(pathname: string): PageKey {
  const rest = stripLocale(pathname).replace(/\/$/, '')
  return PAGES.find((p) => p.path === rest)?.key ?? 'charged'
}
