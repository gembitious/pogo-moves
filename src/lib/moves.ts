// The move dataset (src/data/moves.json), in the shapes the UI looks moves up by.
// Islands import this module directly, so the data ships once as a hashed, cacheable
// chunk shared by every page instead of being serialized into each page's HTML.
import data from '@/data/moves.json'
import type { ChargedMove, FastMove } from './formulas'
import type { MoveRef } from './moveStats'
import type { MoveCategory } from './types'

const dataset = data as unknown as { fast: FastMove[]; charged: ChargedMove[] }

// `unreleased` moves (roar_of_time, spacial_rend) were hidden from the legacy
// charts; keep that behavior.
export const fastMoves: FastMove[] = dataset.fast.filter((m) => !m.unreleased)
export const chargedMoves: ChargedMove[] = dataset.charged.filter((m) => !m.unreleased)

export const fastById = new Map(fastMoves.map((m) => [m.id, m]))
export const chargedById = new Map(chargedMoves.map((m) => [m.id, m]))

// Each move tagged with its category (see MoveRef).
export const MOVE_REFS: Record<MoveCategory, MoveRef[]> = {
  fast: fastMoves.map((move) => ({ category: 'fast', move })),
  charged: chargedMoves.map((move) => ({ category: 'charged', move })),
}
// Any move by id — fast and charged ids never collide (checked by the data tests).
export const moveRefById = new Map([...MOVE_REFS.fast, ...MOVE_REFS.charged].map((ref) => [ref.move.id, ref]))

// Moves locked to Shadow / Purified forms, which the reverse index (base species
// only) omits — so "no users" means "shadow-only", not "missing data".
export const SHADOW_ONLY_MOVES = new Set(['frustration', 'return'])
