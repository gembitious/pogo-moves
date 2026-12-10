// Upstream data sources, and how the scripts load them.
import { readFileSync } from 'node:fs'

export const POKEMINERS_GAME_MASTER = 'https://raw.githubusercontent.com/PokeMiners/game_masters/master/latest/latest.json'
export const PVPOKE_GAME_MASTER = 'https://raw.githubusercontent.com/pvpoke/pvpoke/master/src/data/gamemaster.min.json'
export const pvpokeRankings = (cpCap: number) =>
  `https://raw.githubusercontent.com/pvpoke/pvpoke/master/src/data/rankings/all/overall/rankings-${cpCap}.json`

const args = process.argv.slice(2)
export const hasFlag = (flag: string) => args.includes(flag)
// The value following a flag (`--source path`), if present.
export function flagValue(flag: string): string | undefined {
  const i = args.indexOf(flag)
  const value = i >= 0 ? args[i + 1] : undefined
  return value && !value.startsWith('--') ? value : undefined
}

export async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`fetch failed (${res.status}): ${url}`)
  return res.json() as Promise<T>
}

// Download a source — or, with `--source <path>`, read a local copy instead (path
// relative to the current directory).
export async function loadSource<T>(url: string): Promise<T> {
  const local = flagValue('--source')
  return local ? JSON.parse(readFileSync(local, 'utf8')) : fetchJson<T>(url)
}
