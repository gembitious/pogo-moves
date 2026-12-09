// The data validators (scripts/lib/validate.ts) against the committed data files and
// against the kinds of breakage they exist to catch.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { LEAGUES } from '@/lib/leagues'
import type { PokemonEntry } from '@/lib/pokemonIndex'
import { moveIdsOf, validateMoves, validatePokemonIndex, validateRankings, validateRoster } from '../scripts/lib/validate.ts'

const read = (p: string) => JSON.parse(readFileSync(resolve(process.cwd(), p), 'utf8'))
const moves = read('src/data/moves.json')
const moveIds = moveIdsOf(moves)
const list: PokemonEntry[] = read('public/data/pokemon-index.json')
const reverse: Record<string, string[]> = read('public/data/move-pokemon.json')

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v))

describe('committed data', () => {
  it('moves.json is well-formed', () => {
    expect(validateMoves(moves)).toEqual([])
  })
  it('pokemon-index.json + move-pokemon.json are well-formed and in sync', () => {
    expect(list.length).toBeGreaterThan(1000)
    expect(validatePokemonIndex(list, reverse, moveIds)).toEqual([])
  })
  it.each(LEAGUES)('rankings-%s.json is well-formed', (league) => {
    expect(validateRankings(league, read(`public/data/rankings-${league}.json`))).toEqual([])
  })
})

describe('validateMoves', () => {
  it('rejects a wrong shape outright', () => {
    expect(validateMoves([])).toHaveLength(1)
    expect(validateMoves({ fast: [] })).toHaveLength(1)
  })
  it('reports bad types, missing names and unusable stats per move', () => {
    const bad = clone(moves)
    bad.fast[0].type = 'plasma'
    bad.fast[1].name = ''
    bad.charged[0].pvp = { power: 50, energy: 0 }
    bad.charged[1].pvp = bad.charged[1].pve = null
    expect(validateMoves(bad)).toEqual([
      `${bad.fast[0].id}: invalid type "plasma"`,
      `${bad.fast[1].id}: missing name`,
      `${bad.charged[0].id}: bad charged pvp stats`,
      `${bad.charged[1].id}: has neither pvp nor pve stats`,
    ])
  })
})

describe('validatePokemonIndex', () => {
  const small = () => clone(list.slice(0, 3))
  const reverseOf = (entries: PokemonEntry[]) => {
    const out: Record<string, string[]> = {}
    for (const p of entries) for (const m of [...p.fast, ...p.charged]) (out[m] ??= []).push(p.id)
    return out
  }

  it('accepts a consistent slice', () => {
    const entries = small()
    expect(validatePokemonIndex(entries, reverseOf(entries), moveIds)).toEqual([])
  })
  it('rejects an empty index', () => {
    expect(validatePokemonIndex([], {}, moveIds)).toHaveLength(1)
  })
  it('reports shadow forms, duplicates, the "none" type placeholder and unknown moves', () => {
    const entries = small()
    entries[0].id += '_shadow'
    entries[1].id = entries[2].id
    ;(entries[2].types as string[]).push('none')
    entries[2].fast.push('not_a_move')
    const problems = validatePokemonIndex(entries, reverseOf(entries), moveIds)
    expect(problems).toContain(`${entries[0].id}: shadow forms do not belong in the index`)
    expect(problems).toContain(`${entries[2].id}: duplicate id`)
    expect(problems.some((p) => p.includes('bad types'))).toBe(true)
    expect(problems).toContain(`${entries[2].id}: unknown fast move "not_a_move"`)
  })
  it('reports a malformed sprite path', () => {
    const entries = small()
    entries[0].sprite = 'sprites/1.gif'
    expect(validatePokemonIndex(entries, reverseOf(entries), moveIds)).toEqual([`${entries[0].id}: bad sprite sprites/1.gif`])
  })
  it('reports a reverse index that is stale or points at missing species', () => {
    const entries = small()
    const stale = reverseOf(entries)
    stale[Object.keys(stale)[0]].push('missingno')
    const problems = validatePokemonIndex(entries, stale, moveIds)
    expect(problems.some((p) => p.includes('dangling species "missingno"'))).toBe(true)
    expect(problems.some((p) => p.includes('out of sync'))).toBe(true)
  })
})

describe('validateRankings', () => {
  it('rejects an empty file and malformed entries', () => {
    expect(validateRankings('gl', {})).toEqual(['gl: must be a non-empty object'])
    expect(validateRankings('gl', { azumarill: { score: 90, moveset: [], matchups: [] } })).toEqual([
      'gl:azumarill: bad entry (score/moveset/matchups/counters)',
    ])
  })
})

describe('validateRoster (pvpoke gamemaster)', () => {
  const entry = {
    speciesId: 'bulbasaur',
    speciesName: 'Bulbasaur',
    dex: 1,
    baseStats: { atk: 118, def: 111, hp: 128 },
    types: ['grass', 'poison'],
    fastMoves: ['VINE_WHIP'],
    chargedMoves: ['SLUDGE_BOMB'],
    released: true,
  }
  it('accepts the shape the index builder reads, including the "none" type slot', () => {
    expect(validateRoster([entry, { ...entry, speciesId: 'pikachu', types: ['electric', 'none'] }])).toEqual([])
  })
  it('rejects a missing roster', () => {
    expect(validateRoster(undefined)).toHaveLength(1)
    expect(validateRoster([])).toHaveLength(1)
  })
  it('reports drifted fields', () => {
    const problems = validateRoster([
      { ...entry, baseStats: { atk: 0, def: 111, hp: 128 } },
      { ...entry, fastMoves: undefined },
      { ...entry, speciesId: 'x', types: ['gas'] },
    ])
    expect(problems).toEqual([
      'bulbasaur: bad baseStats',
      'bulbasaur: duplicate speciesId',
      'bulbasaur: fastMoves/chargedMoves must be arrays',
      'x: bad types ["gas"]',
    ])
  })
})
