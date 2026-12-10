// Sanity check for the committed data files — runs in CI and inside the weekly
// refresh so a bad seasonal edit or a broken upstream pull fails the build instead
// of shipping. The rules themselves live in lib/validate.ts.
//   src/data/moves.json                 hand-curated names + GAME_MASTER stats
//   public/data/pokemon-index.json      species index (pvpoke roster, refreshed weekly)
//   public/data/move-pokemon.json       its reverse index
//   public/data/rankings-*.json         pvpoke league rankings (refreshed weekly)
import type { MoveDataset } from '../src/lib/formulas.ts'
import { LEAGUES } from '../src/lib/leagues.ts'
import { MOVES, MOVE_POKEMON, POKEMON_INDEX, rankingsFile, readJson } from './lib/files.ts'
import { loadSpeciesLayer } from './lib/species.ts'
import { moveIdsOf, validateIndexFreshness, validateMoves, validatePokemonIndex, validateRankings } from './lib/validate.ts'

const moves = readJson<MoveDataset>(MOVES)
const index = readJson<unknown[]>(POKEMON_INDEX)

const errors = validateMoves(moves)
// The index is only meaningful against a well-formed move list.
if (errors.length === 0) errors.push(...validatePokemonIndex(index, readJson(MOVE_POKEMON), moveIdsOf(moves)))
// Names and sprites are baked into the index, so a name-table or sprite change that
// wasn't followed by a rebuild would otherwise ship a stale index unnoticed.
const stale = validateIndexFreshness(index, loadSpeciesLayer())
errors.push(...stale)
for (const league of LEAGUES) errors.push(...validateRankings(`rankings-${league}`, readJson(rankingsFile(league))))

console.log(
  `checked ${moves.fast?.length} fast + ${moves.charged?.length} charged moves, ${index.length} species, ${LEAGUES.length} ranking files; errors: ${errors.length}`,
)
const SHOW = 30 // a schema drift can fail every entry — don't flood the log
for (const e of errors.slice(0, SHOW)) console.log('  ' + e)
if (errors.length > SHOW) console.log(`  … and ${errors.length - SHOW} more`)
if (stale.length) console.log('\nthe index is out of date — rebuild it: npm run build-pokemon-index -- --local --write')
process.exit(errors.length === 0 ? 0 : 1)
