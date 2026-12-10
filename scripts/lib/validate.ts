// Schema checks for the committed data files — the one definition of "well-formed"
// that check-data (CI + the weekly refresh) and the builders share. Each validator
// takes untrusted JSON and returns a list of problems ("<id>: <what's wrong>").
// The shapes mirror the app's own types: MoveDataset, PokemonEntry, Rankings.
import type { MoveDataset } from '../../src/lib/formulas.ts'
import { POKEMON_TYPES } from '../../src/lib/types.ts'
import type { SpeciesLayer } from './species.ts'

const TYPES = new Set<unknown>(POKEMON_TYPES)
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const positive = (v: unknown): v is number => num(v) && v > 0
const text = (v: unknown): v is string => typeof v === 'string' && v.length > 0
const record = (v: unknown): v is Record<string, any> => typeof v === 'object' && v !== null && !Array.isArray(v)

// Collects "<id>: <message>" for every failed expectation.
function checker() {
  const problems: string[] = []
  const want = (cond: unknown, id: unknown, msg: string) => {
    if (!cond) problems.push(`${id}: ${msg}`)
  }
  return { problems, want }
}

// src/data/moves.json
export function validateMoves(data: unknown): string[] {
  const { problems, want } = checker()
  if (!record(data) || !Array.isArray(data.fast) || !Array.isArray(data.charged)) return ['moves: must be { fast: [], charged: [] }']
  const common = (m: any) => {
    want(text(m.id), m.id, 'missing id')
    want(text(m.name), m.id, 'missing name')
    want(text(m.nameEn), m.id, 'missing nameEn')
    want(TYPES.has(m.type), m.id, `invalid type "${m.type}"`)
    want(m.pvp || m.pve, m.id, 'has neither pvp nor pve stats')
  }
  for (const m of data.fast) {
    common(m)
    if (m.pvp) want(num(m.pvp.power) && m.pvp.turn > 0 && num(m.pvp.energyGain), m.id, 'bad fast pvp stats')
    if (m.pve) want(num(m.pve.power) && m.pve.duration > 0 && m.pve.energyGain > 0, m.id, 'bad fast pve stats')
  }
  for (const m of data.charged) {
    common(m)
    if (m.pvp) want(num(m.pvp.power) && m.pvp.energy > 0, m.id, 'bad charged pvp stats')
    if (m.pve) want(num(m.pve.power) && m.pve.energy > 0 && m.pve.duration > 0, m.id, 'bad charged pve stats')
  }
  return problems
}

export const moveIdsOf = (moves: MoveDataset) => new Set([...moves.fast, ...moves.charged].map((m) => m.id))

// The pvpoke gamemaster's pokemon[] — the fields build-pokemon-index consumes. Its
// shape can drift upstream, so the builder checks it before deriving anything.
export function validateRoster(roster: unknown): string[] {
  const { problems, want } = checker()
  if (!Array.isArray(roster) || roster.length === 0) return ['roster: gamemaster has no pokemon[]']
  const seen = new Set<string>()
  for (const p of roster) {
    if (!record(p)) {
      want(false, '?', 'entry must be an object')
      continue
    }
    const id = text(p.speciesId) ? p.speciesId : '?'
    want(id !== '?', id, 'missing speciesId')
    want(!seen.has(id), id, 'duplicate speciesId')
    seen.add(id)
    want(text(p.speciesName), id, 'missing speciesName')
    want(Number.isInteger(p.dex) && p.dex > 0, id, `bad dex ${p.dex}`)
    const s = p.baseStats
    want(s && positive(s.atk) && positive(s.def) && positive(s.hp), id, 'bad baseStats')
    want(
      Array.isArray(p.types) && p.types.length > 0 && p.types.every((t: unknown) => t === 'none' || TYPES.has(t)),
      id,
      `bad types ${JSON.stringify(p.types)}`,
    )
    want(Array.isArray(p.fastMoves) && Array.isArray(p.chargedMoves), id, 'fastMoves/chargedMoves must be arrays')
    want(p.released == null || typeof p.released === 'boolean', id, 'released must be boolean')
  }
  return problems
}

// public/data/pokemon-index.json (PokemonEntry[]) + move-pokemon.json (its reverse index)
export function validatePokemonIndex(list: unknown, reverse: unknown, moveIds: Set<string>): string[] {
  const { problems, want } = checker()
  if (!Array.isArray(list) || list.length === 0) return ['pokemon-index: must be a non-empty array']
  const ids = new Set<string>()
  const expected: Record<string, string[]> = {} // the reverse index this list implies
  for (const p of list) {
    if (!record(p)) {
      want(false, '?', 'entry must be an object')
      continue
    }
    const id = text(p.id) ? p.id : '?'
    want(id !== '?', id, 'missing id')
    want(!ids.has(id), id, 'duplicate id')
    ids.add(id)
    want(!id.endsWith('_shadow'), id, 'shadow forms do not belong in the index')
    want(text(p.name), id, 'missing name')
    want(text(p.nameEn), id, 'missing nameEn')
    want(Number.isInteger(p.dex) && p.dex > 0, id, `bad dex ${p.dex}`)
    want(positive(p.atk) && positive(p.def) && positive(p.hp), id, 'bad base stats')
    want(Array.isArray(p.types) && p.types.length > 0 && p.types.every((t: unknown) => TYPES.has(t)), id, `bad types ${JSON.stringify(p.types)}`)
    want(p.sprite === null || (typeof p.sprite === 'string' && /^images\/pokemon\/.+\.png$/.test(p.sprite)), id, `bad sprite ${p.sprite}`)
    want(p.family === null || text(p.family), id, 'bad family')
    want(p.shadow === undefined || p.shadow === true, id, 'shadow must be true or absent')
    for (const key of ['fast', 'charged'] as const) {
      const moves: unknown = p[key]
      if (!Array.isArray(moves)) {
        want(false, id, `${key} must be an array`)
        continue
      }
      for (const m of moves) {
        want(moveIds.has(m), id, `unknown ${key} move "${m}"`)
        ;(expected[m] ??= []).push(id)
      }
    }
  }
  if (!record(reverse)) return [...problems, 'move-pokemon: must be an object']
  for (const [move, users] of Object.entries(reverse)) {
    want(Array.isArray(users) && users.length > 0, `move-pokemon:${move}`, 'must list at least one species')
    for (const id of Array.isArray(users) ? users : []) want(ids.has(id), `move-pokemon:${move}`, `dangling species "${id}"`)
  }
  want(JSON.stringify(reverse) === JSON.stringify(expected), 'move-pokemon', 'is out of sync with pokemon-index (rebuild both)')
  return problems
}

// Does the index still match the local files its names and sprites are derived from?
// A Korean name or a sprite added without rebuilding the index shows up here. (Which
// species learn a newly added move is only known upstream, so that needs a rebuild.)
export function validateIndexFreshness(list: unknown, layer: Pick<SpeciesLayer, 'name' | 'sprite'>): string[] {
  const { problems, want } = checker()
  if (!Array.isArray(list)) return problems
  for (const p of list) {
    if (!record(p) || !text(p.nameEn) || !Number.isInteger(p.dex)) continue // validatePokemonIndex reports these
    const name = layer.name(p.dex, p.nameEn)
    const sprite = layer.sprite(p.dex, p.nameEn)
    want(p.name === name, p.id, `stale name "${p.name}" (the name tables say "${name}")`)
    want(p.sprite === sprite, p.id, `stale sprite ${p.sprite} (the sprite folder says ${sprite})`)
  }
  return problems
}

// public/data/rankings-<league>.json (Rankings)
export function validateRankings(label: string, data: unknown): string[] {
  const { problems, want } = checker()
  if (!record(data) || Object.keys(data).length === 0) return [`${label}: must be a non-empty object`]
  for (const [id, e] of Object.entries(data)) {
    want(
      e && num(e.score) && Array.isArray(e.moveset) && Array.isArray(e.matchups) && Array.isArray(e.counters),
      `${label}:${id}`,
      'bad entry (score/moveset/matchups/counters)',
    )
  }
  return problems
}

// Abort a builder before it writes anything malformed.
export function assertValid(what: string, problems: string[]) {
  if (problems.length === 0) return
  const SHOW = 20
  const more = problems.length > SHOW ? `\n  … and ${problems.length - SHOW} more` : ''
  throw new Error(`${what} failed validation (${problems.length}):\n  ${problems.slice(0, SHOW).join('\n  ')}${more}`)
}
