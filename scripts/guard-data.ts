// Magnitude guard for the weekly data refresh — the last line of defence before
// auto-merge. check-data validates *shape*; this validates *volume*. An upstream
// outage or schema drift that silently drops most of the roster/rankings would
// otherwise pass every other check (types, tests, build) and ship to production.
//
// Compares the regenerated files in the working tree against the committed
// versions (HEAD), so it must run AFTER the build-* scripts and BEFORE committing.
//
//   node scripts/guard-data.ts
//   DATA_GUARD_MAX_DROP=0.2 node scripts/guard-data.ts   # allow a larger, deliberate drop
import type { MoveDataset } from '../src/lib/formulas.ts'
import { LEAGUES } from '../src/lib/leagues.ts'
import { MOVES, POKEMON_INDEX, headJson, rankingsFile, readJson } from './lib/files.ts'

// `||` not `??`: an empty env var (e.g. an unset workflow input) must fall back too.
const parsed = Number(process.env.DATA_GUARD_MAX_DROP || 0.05)
const MAX_DROP = Number.isFinite(parsed) && parsed >= 0 && parsed <= 1 ? parsed : 0.05

const count = (v: unknown[] | object) => (Array.isArray(v) ? v.length : Object.keys(v).length)

interface Check {
  label: string
  path: string
  size: (data: any) => number
  allow: number // allowed fractional drop
}
const CHECKS: Check[] = [
  { label: 'index (pokemon-index.json)', path: POKEMON_INDEX, size: count, allow: MAX_DROP },
  ...LEAGUES.map((l) => ({ label: `rankings ${l.toUpperCase()}`, path: rankingsFile(l), size: count, allow: MAX_DROP })),
  // build-data preserves the existing move roster, so these can only grow — any drop is a bug.
  { label: 'fast moves', path: MOVES, size: (m: MoveDataset) => m.fast.length, allow: 0 },
  { label: 'charged moves', path: MOVES, size: (m: MoveDataset) => m.charged.length, allow: 0 },
]

const failures: string[] = []
for (const { label, path, size, allow } of CHECKS) {
  const cur = size(readJson(path))
  const prev = headJson(path) // null → not committed yet (first run), nothing to compare against
  const before = prev ? size(prev) : null
  let status = 'ok'
  if (cur === 0) {
    status = 'EMPTY'
    failures.push(`${label}: regenerated file is empty`)
  } else if (before != null && cur < before * (1 - allow)) {
    status = 'DROP'
    failures.push(`${label}: ${before} → ${cur} (−${((1 - cur / before) * 100).toFixed(1)}%, limit ${(allow * 100).toFixed(0)}%)`)
  }
  console.log(`${status.padEnd(6)} ${label.padEnd(28)} ${before ?? '-'} → ${cur}`)
}

if (failures.length) {
  console.error('\n❌ data guard failed — refusing to ship this refresh:')
  for (const f of failures) console.error('  - ' + f)
  console.error('\nIf the drop is deliberate, re-run with DATA_GUARD_MAX_DROP=<fraction> (e.g. 0.2).')
  process.exit(1)
}
console.log(`\n✅ data guard passed (max allowed drop ${(MAX_DROP * 100).toFixed(0)}%)`)
