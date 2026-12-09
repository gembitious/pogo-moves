// Repo-relative file access for the data scripts, plus the paths of the data files
// they read and write (so a path lives in one place, not in every script).
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { League } from '../../src/lib/leagues.ts'

export const ROOT = resolve(import.meta.dirname, '../..')
export const abs = (path: string) => resolve(ROOT, path)

export const MOVES = 'src/data/moves.json'
export const POKEMON_INDEX = 'public/data/pokemon-index.json'
export const MOVE_POKEMON = 'public/data/move-pokemon.json'
export const rankingsFile = (league: League) => `public/data/rankings-${league}.json`
export const SPRITES_DIR = 'public/images/pokemon'
export const CPM_MODULE = 'src/lib/cpm.ts'

export const readText = (path: string) => readFileSync(abs(path), 'utf8')
export const readJson = <T>(path: string): T => JSON.parse(readText(path))
export function writeText(path: string, text: string) {
  mkdirSync(dirname(abs(path)), { recursive: true })
  writeFileSync(abs(path), text)
}

// The committed (HEAD) version of a JSON file, or null if it isn't committed yet.
// The refresh scripts compare it with the regenerated working-tree file.
export function headJson<T>(path: string): T | null {
  try {
    return JSON.parse(execFileSync('git', ['show', `HEAD:${path}`], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 }))
  } catch {
    return null
  }
}
