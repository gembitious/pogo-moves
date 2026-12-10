// Localized stat readouts for a move — the one place that words a move's numbers,
// shared by the chart tooltip / panel, the move page and the Pokémon page's move rows.
import { chargedDpe, chargedPveDps, fastPvpDpt, fastPvpEpt, type ChargedMove, type FastMove } from './formulas'
import { fmt, type Dictionary } from './i18n'
import type { MoveMode } from './types'

// A move together with its category, so the two stat shapes narrow without casts.
export type MoveRef = { category: 'fast'; move: FastMove } | { category: 'charged'; move: ChargedMove }

function buffLines(pvp: ChargedMove['pvp'], dict: Dictionary): string[] {
  if (!pvp?.buffs) return []
  const chance = fmt(dict.move.buffChance, { chance: Math.round((pvp.buffApplyChance ?? 0) * 100) })
  const target = pvp.buffTarget === 'self' ? dict.move.self : dict.move.opponent
  const [atk, def] = pvp.buffs
  const parts: string[] = []
  const rank = (n: number) => (n > 0 ? fmt(dict.move.rankUp, { n }) : fmt(dict.move.rankDown, { n: Math.abs(n) }))
  if (atk !== 0) parts.push(`${dict.move.attack} ${rank(atk)}`)
  if (def !== 0) parts.push(`${dict.move.defense} ${rank(def)}`)
  return [`${chance} ${target} ${parts.join(', ')}`]
}

// Full readout — a raw-stat line, then a derived-metric line (+ a buff line).
// null when the move has no stats in that mode. Fast moves are PvP-only here, so
// `mode` only picks between a charged move's two stat blocks.
export function statLines(ref: MoveRef, mode: MoveMode, dict: Dictionary): string[] | null {
  const { damage, energy, turn } = dict.move
  if (ref.category === 'fast') {
    const p = ref.move.pvp
    return p && [`${damage} ${p.power} · ${energy} ${p.energyGain} · ${turn} ${p.turn}`, `DPT ${fastPvpDpt(p)} · EPT ${fastPvpEpt(p)}`]
  }
  if (mode === 'pvp') {
    const p = ref.move.pvp
    return p && [`${damage} ${p.power} · ${energy} ${p.energy}`, `DPE ${chargedDpe(p)}`, ...buffLines(p, dict)]
  }
  const p = ref.move.pve
  return p && [`${damage} ${p.power} · ${energy} ${p.energy}`, `DPS ${chargedPveDps(p)} · DPE ${chargedDpe(p)}`]
}

// The readout for a move on its own (PvP first; PvE for PvE-only charged moves).
export const bestStatLines = (ref: MoveRef, dict: Dictionary): string[] | null =>
  statLines(ref, 'pvp', dict) ?? statLines(ref, 'pve', dict)

// Compact one-line readout for a move row (PvP stats, else just the PvE basics).
export function statSummary(ref: MoveRef, dict: Dictionary): string | null {
  const { damage, energy } = dict.move
  if (ref.category === 'fast') {
    const { pvp, pve } = ref.move
    if (pvp) return `${damage} ${pvp.power} · DPT ${fastPvpDpt(pvp)} · EPT ${fastPvpEpt(pvp)}`
    return pve ? `${damage} ${pve.power}` : null
  }
  const { pvp, pve } = ref.move
  if (pvp) return `${damage} ${pvp.power} · ${energy} ${pvp.energy} · DPE ${chargedDpe(pvp)}`
  return pve ? `${damage} ${pve.power} · ${energy} ${pve.energy}` : null
}
