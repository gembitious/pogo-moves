// URL builders — the single place that knows the site's path layout, so links
// between pages (and to public assets) can't drift apart across components.
import type { Locale } from './i18n'
import type { MoveCategory, PokemonType } from './types'

const base = import.meta.env.BASE_URL

// A file under public/ (respects a deployed base path).
export const asset = (path: string) => `${base}${path}`

export const typeIconSrc = (type: PokemonType) => asset(`images/types/${type}.png`)

// A category's scatter chart page (fast page / charged index).
export const chartPageHref = (locale: Locale, category: MoveCategory) => `${base}${locale}${category === 'fast' ? '/fast' : ''}`

// A move on its scatter chart, with its panel open.
export const chartHref = (locale: Locale, moveId: string, category: MoveCategory) =>
  `${chartPageHref(locale, category)}?m=${moveId}`

// A move's detail page.
export const moveHref = (locale: Locale, moveId: string) => `${base}${locale}/move?m=${moveId}`

export const pokemonHref = (locale: Locale, speciesId: string) => `${base}${locale}/pokemon?p=${speciesId}`
