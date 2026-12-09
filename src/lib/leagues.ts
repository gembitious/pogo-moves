// The three GO Battle League formats. Dependency-free on purpose: the data scripts
// (plain Node) import this module too.
export type League = 'gl' | 'ul' | 'ml'
export const LEAGUES: League[] = ['gl', 'ul', 'ml']
export const isLeague = (v: unknown): v is League => LEAGUES.includes(v as League)

// CP cap per league — also how pvpoke names its ranking files (rankings-1500.json).
export const CP_CAPS: Record<League, number> = { gl: 1500, ul: 2500, ml: 10000 }
