// Build the client-side species indexes for the move<->pokemon features straight
// from the pvpoke gamemaster (roster, stats, movesets, shadow eligibility), layering
// on Korean names (scripts/data) and the sprites we have (public/images/pokemon).
// Only these slim indexes are committed — the UI lazy-fetches them.
//
//   node scripts/build-pokemon-index.ts                  # fetch pvpoke, compare only, print a report
//   node scripts/build-pokemon-index.ts --write          # also rewrite both files
//   node scripts/build-pokemon-index.ts --source <path>  # use a local gamemaster json
//   node scripts/build-pokemon-index.ts --local --write  # no download: re-apply names, sprites and
//                                                        # the move list to the committed roster
//
//   public/data/pokemon-index.json : released non-shadow species (PokemonEntry[])
//   public/data/move-pokemon.json  : reverse index  moveId -> [speciesId]
//
// --local is for a local edit (a Korean name, a sprite, a removed move): it changes
// only what that edit implies, where a full rebuild also pulls in whatever pvpoke
// changed. Which species learn a NEW move is only known upstream — that needs the
// full rebuild.
import type { MoveDataset } from '../src/lib/formulas.ts'
import type { PokemonEntry } from '../src/lib/pokemonIndex.ts'
import type { PokemonType } from '../src/lib/types.ts'
import { MOVES, MOVE_POKEMON, POKEMON_INDEX, readJson, writeText } from './lib/files.ts'
import { jsonLines } from './lib/json-lines.ts'
import { PVPOKE_GAME_MASTER, hasFlag, loadSource } from './lib/sources.ts'
import { loadSpeciesLayer } from './lib/species.ts'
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

const local = hasFlag('--local')
const moveIds = moveIdsOf(readJson<MoveDataset>(MOVES))
const layer = loadSpeciesLayer()
// Moves we don't chart are dropped.
const charted = (ids: string[]) => [...new Set(ids.filter((id) => moveIds.has(id)))]

// The index on disk: what the report compares against, and the roster for --local.
let previous: PokemonEntry[] = []
try {
  previous = readJson<PokemonEntry[]>(POKEMON_INDEX)
} catch {
  if (local) throw new Error(`--local needs an existing ${POKEMON_INDEX} to start from`)
  /* first run — everything counts as added */
}

async function fromPvpoke(): Promise<PokemonEntry[]> {
  const roster = (await loadSource<{ pokemon?: PvpokePokemon[] }>(PVPOKE_GAME_MASTER)).pokemon ?? []
  assertValid('pvpoke gamemaster', validateRoster(roster))
  console.log(`pvpoke roster: ${roster.length} entries`)
  return roster
    .filter((p) => p.released && !p.speciesId.endsWith('_shadow'))
    .map((p) => ({
      id: p.speciesId,
      dex: p.dex,
      name: layer.name(p.dex, p.speciesName),
      nameEn: p.speciesName,
      types: p.types.filter((t) => t !== 'none') as PokemonType[],
      atk: p.baseStats.atk,
      def: p.baseStats.def,
      hp: p.baseStats.hp,
      fast: charted(p.fastMoves.map((id) => id.toLowerCase())), // lowercased to match our move ids
      charged: charted(p.chargedMoves.map((id) => id.toLowerCase())),
      sprite: layer.sprite(p.dex, p.speciesName),
      family: p.family?.id ?? null,
      ...((p.tags ?? []).includes('shadoweligible') ? { shadow: true as const } : {}),
    }))
}

// The committed roster with only the locally derived fields redone (key order kept).
const fromCommitted = (): PokemonEntry[] =>
  previous.map((p) => ({
    ...p,
    name: layer.name(p.dex, p.nameEn),
    fast: charted(p.fast),
    charged: charted(p.charged),
    sprite: layer.sprite(p.dex, p.nameEn),
  }))

const list = local ? fromCommitted() : await fromPvpoke()

const reverse: Record<string, string[]> = {}
for (const p of list) for (const move of [...p.fast, ...p.charged]) (reverse[move] ??= []).push(p.id)

assertValid('pokemon index', validatePokemonIndex(list, reverse, moveIds))

// ---- drift vs the files on disk --------------------------------------------
const before = new Map(previous.map((p) => [p.id, JSON.stringify(p)]))
const after = new Set(list.map((p) => p.id))
const added = list.filter((p) => !before.has(p.id)).map((p) => p.id)
const removed = previous.filter((p) => !after.has(p.id)).map((p) => p.id)
const changed = list.filter((p) => before.has(p.id) && before.get(p.id) !== JSON.stringify(p)).map((p) => p.id)
const some = (ids: string[]) => (ids.length ? ' → ' + ids.slice(0, 40).join(', ') + (ids.length > 40 ? ` … (+${ids.length - 40})` : '') : '')

const indexJson = jsonLines(list)
const reverseJson = jsonLines(reverse)

// ---- report ----------------------------------------------------------------
const kb = (s: string) => `${(s.length / 1024).toFixed(0)}KB`
const noSprite = list.filter((p) => !p.sprite)
const koGap = [...new Set(list.filter((p) => !layer.hasKoName(p.dex)).map((p) => p.dex))]
console.log(`species (released, non-shadow): ${list.length} (was ${previous.length})`)
console.log(`  added:   ${added.length}${some(added)}`)
console.log(`  removed: ${removed.length}${some(removed)}`)
console.log(`  changed: ${changed.length}${some(changed)}`)
console.log(`  with sprite: ${list.length - noSprite.length}, missing: ${noSprite.length}`)
console.log(`  no Korean base name: ${koGap.length}${koGap.length ? ' → dex ' + koGap.join(',') : ''}`)
console.log(`reverse index: ${Object.keys(reverse).length} moves`)
console.log(`output sizes: pokemon-index ${kb(indexJson)}, move-pokemon ${kb(reverseJson)}`)

if (hasFlag('--write')) {
  writeText(POKEMON_INDEX, indexJson + '\n')
  writeText(MOVE_POKEMON, reverseJson + '\n')
  console.log(`\nwrote ${POKEMON_INDEX} + ${MOVE_POKEMON}`)
} else {
  console.log('\n(compare only — pass --write to update the index files)')
}
