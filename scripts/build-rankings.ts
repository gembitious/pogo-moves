// Slim pvpoke "overall" rankings (GL/UL/ML) into per-league client indexes:
//   public/data/rankings-{gl,ul,ml}.json  =  { [speciesId]: { score, moveset, matchups, counters } }
// Network fetch (pvpoke) → run manually or via the weekly workflow, then commit:
//   node scripts/build-rankings.ts
import { CP_CAPS, LEAGUES, type League } from '../src/lib/leagues.ts'
import type { Rankings } from '../src/lib/rankings.ts'
import { rankingsFile, writeText } from './lib/files.ts'
import { fetchJson, pvpokeRankings } from './lib/sources.ts'
import { assertValid, validateRankings } from './lib/validate.ts'

// One entry of pvpoke's rankings-<cap>.json (only the fields we keep).
interface PvpokeRanking {
  speciesId: string
  score: number
  moveset?: string[]
  matchups?: { opponent: string }[]
  counters?: { opponent: string }[]
}

// Fetch and check every league before writing any, so a failure part-way can't
// leave this week's GL next to last week's ML.
const built: [League, Rankings][] = []
for (const league of LEAGUES) {
  const out: Rankings = {}
  for (const e of await fetchJson<PvpokeRanking[]>(pvpokeRankings(CP_CAPS[league]))) {
    out[e.speciesId] = {
      score: e.score,
      moveset: (e.moveset ?? []).map((m) => m.toLowerCase()), // match our lowercased move ids
      matchups: (e.matchups ?? []).map((x) => x.opponent), // best matchups (it beats these)
      counters: (e.counters ?? []).map((x) => x.opponent), // worst (these beat it)
    }
  }
  assertValid(`rankings-${league}`, validateRankings(`rankings-${league}`, out))
  built.push([league, out])
}

for (const [league, out] of built) {
  // Kept on one line on purpose: pvpoke rescores nearly every species each refresh
  // (scores + matchups all shift), so a per-record layout would add ~1k lines of
  // unreviewable diff every week. The workflow's PR summary reports the deltas instead.
  const json = JSON.stringify(out)
  writeText(rankingsFile(league), json + '\n')
  console.log(`rankings-${league}: ${Object.keys(out).length} entries, ${(json.length / 1024).toFixed(0)}KB`)
}
