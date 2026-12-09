// Build the client-side species indexes for the move<->pokemon features straight
// from the pvpoke gamemaster (roster, stats, movesets, shadow eligibility), layering
// on Korean names (scripts/data) and the sprites we have (public/images/pokemon).
// Only these slim indexes are committed — the UI lazy-fetches them.
//
//   node scripts/build-pokemon-index.ts                  # fetch pvpoke, rewrite both files
//   node scripts/build-pokemon-index.ts --source <path>  # use a local gamemaster json
//
//   public/data/pokemon-index.json : released non-shadow species (PokemonEntry[])
//   public/data/move-pokemon.json  : reverse index  moveId -> [speciesId]
//
// Prints what changed against the files on disk; `git diff` shows the rest.
import { readdirSync } from 'node:fs'
import type { MoveDataset } from '../src/lib/formulas.ts'
import type { PokemonEntry } from '../src/lib/pokemonIndex.ts'
import type { PokemonType } from '../src/lib/types.ts'
import { MOVES, MOVE_POKEMON, POKEMON_INDEX, SPRITES_DIR, abs, readJson, readText, writeText } from './lib/files.ts'
import { jsonLines } from './lib/json-lines.ts'
import { PVPOKE_GAME_MASTER, loadSource } from './lib/sources.ts'
import { assertValid, moveIdsOf, validatePokemonIndex, validateRoster } from './lib/validate.ts'

// One entry of the gamemaster's pokemon[] (only the fields we read; validateRoster checks them).
interface PvpokePokemon {
  speciesId: string
  speciesName: string // "Raichu (Alolan)"
  dex: number
  baseStats: { atk: number; def: number; hp: number }
  types: string[] // second slot is "none" for single-type species
  fastMoves: string[] // UPPERCASE move ids
  chargedMoves: string[]
  released?: boolean
  family?: { id?: string }
  tags?: string[]
}

const roster = (await loadSource<{ pokemon?: PvpokePokemon[] }>(PVPOKE_GAME_MASTER)).pokemon ?? []
assertValid('pvpoke gamemaster', validateRoster(roster))

const moveIds = moveIdsOf(readJson<MoveDataset>(MOVES))

// Korean species names by national dex (PokeAPI species-i18n + manual overrides).
const ko = new Map<string, string>()
for (const line of readText('scripts/data/species-i18n.csv').split('\n').slice(1)) {
  const c = line.split(',')
  if (c[1] === '3') ko.set(c[0], c[2])
}
const koExtra = readJson<Record<string, string>>('scripts/data/species-ko-extra.json')
const koBase = (dex: number): string | undefined => koExtra[dex] ?? ko.get(String(dex))
const sprites = new Set(readdirSync(abs(SPRITES_DIR)).map((f) => f.replace(/\.png$/, '')))

// form label (speciesName parenthetical) -> Korean
const FORM_KO: Record<string, string> = {
  shadow: '섀도', mega: '메가', 'mega x': '메가 X', 'mega y': '메가 Y', primal: '원시',
  alolan: '알로라', galarian: '가라르', hisuian: '히스이', paldean: '팔데아',
  therian: '영물', origin: '오리진', incarnate: '화신', attack: '어택', defense: '디펜스', speed: '스피드',
}
// form label -> sprite filename suffix (where it differs)
const SPRITE_FORM: Record<string, string> = { alolan: 'alola', galarian: 'galarian', hisuian: 'hisuian', paldean: 'paldea' }

const formOf = (name: string) => name.match(/\(([^)]+)\)$/)?.[1] ?? null
const baseName = (name: string) => name.replace(/ \([^)]+\)$/, '')

function koOf(p: PvpokePokemon) {
  const base = koBase(p.dex) ?? baseName(p.speciesName)
  const form = formOf(p.speciesName)
  return form ? `${base} (${FORM_KO[form.toLowerCase()] ?? form})` : base
}
function spriteOf(p: PvpokePokemon) {
  const form = formOf(p.speciesName)
  if (form) {
    const sf = SPRITE_FORM[form.toLowerCase()] ?? form.toLowerCase().replace(/[^a-z0-9]+/g, '_')
    if (sprites.has(`${p.dex}_${sf}`)) return `images/pokemon/${p.dex}_${sf}.png`
  }
  return sprites.has(String(p.dex)) ? `images/pokemon/${p.dex}.png` : null
}
// Lowercased to match our move ids; moves we don't chart are dropped.
const normMoves = (ids: string[]) => [...new Set(ids.map((x) => x.toLowerCase()).filter((id) => moveIds.has(id)))]

const list: PokemonEntry[] = roster
  .filter((p) => p.released && !p.speciesId.endsWith('_shadow'))
  .map((p) => ({
    id: p.speciesId,
    dex: p.dex,
    name: koOf(p),
    nameEn: p.speciesName,
    types: p.types.filter((t) => t !== 'none') as PokemonType[],
    atk: p.baseStats.atk,
    def: p.baseStats.def,
    hp: p.baseStats.hp,
    fast: normMoves(p.fastMoves),
    charged: normMoves(p.chargedMoves),
    sprite: spriteOf(p),
    family: p.family?.id ?? null,
    ...((p.tags ?? []).includes('shadoweligible') ? { shadow: true as const } : {}),
  }))

const reverse: Record<string, string[]> = {}
for (const p of list) for (const move of [...p.fast, ...p.charged]) (reverse[move] ??= []).push(p.id)

assertValid('pokemon index', validatePokemonIndex(list, reverse, moveIds))

// ---- drift vs the files on disk --------------------------------------------
let previous: PokemonEntry[] = []
try {
  previous = readJson<PokemonEntry[]>(POKEMON_INDEX)
} catch {
  /* first run — everything counts as added */
}
const before = new Map(previous.map((p) => [p.id, JSON.stringify(p)]))
const after = new Set(list.map((p) => p.id))
const added = list.filter((p) => !before.has(p.id)).map((p) => p.id)
const removed = previous.filter((p) => !after.has(p.id)).map((p) => p.id)
const changed = list.filter((p) => before.has(p.id) && before.get(p.id) !== JSON.stringify(p)).map((p) => p.id)
const some = (ids: string[]) => (ids.length ? ' → ' + ids.slice(0, 40).join(', ') + (ids.length > 40 ? ` … (+${ids.length - 40})` : '') : '')

const indexJson = jsonLines(list)
const reverseJson = jsonLines(reverse)
writeText(POKEMON_INDEX, indexJson + '\n')
writeText(MOVE_POKEMON, reverseJson + '\n')

// ---- report ----------------------------------------------------------------
const kb = (s: string) => `${(s.length / 1024).toFixed(0)}KB`
const noSprite = list.filter((p) => !p.sprite)
const koGap = [...new Set(list.filter((p) => !koBase(p.dex)).map((p) => p.dex))]
console.log(`pvpoke roster: ${roster.length} → species (released, non-shadow): ${list.length} (was ${previous.length})`)
console.log(`  added:   ${added.length}${some(added)}`)
console.log(`  removed: ${removed.length}${some(removed)}`)
console.log(`  changed: ${changed.length}${some(changed)}`)
console.log(`  with sprite: ${list.length - noSprite.length}, missing: ${noSprite.length}`)
console.log(`  no Korean base name: ${koGap.length}${koGap.length ? ' → dex ' + koGap.join(',') : ''}`)
console.log(`reverse index: ${Object.keys(reverse).length} moves`)
console.log(`output sizes: pokemon-index ${kb(indexJson)}, move-pokemon ${kb(reverseJson)}`)
