// Pure move → chart-point mapping, shared by the scatter and the list view.
import { chargedDpe, chargedPveDps, fastPvpDpt, fastPvpEpt } from './formulas'
import { localName, type Dictionary, type Locale } from './i18n'
import { statLines, type MoveRef } from './moveStats'
import type { MoveMode, PokemonType } from './types'

export interface Point {
  id: string
  label: string
  type: PokemonType
  power: number
  x: number
  y: number
  lines: string[]
}

// Where a move sits on its chart: fast = DPT × EPT, charged PvP = Energy × DPE,
// charged PvE = DPS × DPE. null when it has no stats in that mode.
function coords(ref: MoveRef, mode: MoveMode): { power: number; x: number; y: number } | null {
  if (ref.category === 'fast') {
    const p = ref.move.pvp
    return p && { power: p.power, x: fastPvpDpt(p), y: fastPvpEpt(p) }
  }
  if (mode === 'pvp') {
    const p = ref.move.pvp
    return p && { power: p.power, x: p.energy, y: chargedDpe(p) }
  }
  const p = ref.move.pve
  return p && { power: p.power, x: chargedPveDps(p), y: chargedDpe(p) }
}

// Chart points for the moves that have stats in `mode` (the rest are left out).
export function buildPoints(refs: MoveRef[], mode: MoveMode, dict: Dictionary, locale: Locale): Point[] {
  const points: Point[] = []
  for (const ref of refs) {
    const at = coords(ref, mode)
    const lines = at && statLines(ref, mode, dict)
    if (at && lines) points.push({ id: ref.move.id, label: localName(locale, ref.move), type: ref.move.type, ...at, lines })
  }
  return points
}
