// PvP damage — the exact Pokémon GO formula (verbatim constants from pvpoke's
// DamageCalculator), so breakpoints land on the right integer. This is a single-hit
// calculation, NOT a battle sim.

// Niantic's exact float multipliers (pvpoke DamageMultiplier). Type effectiveness
// lives in typeEffectiveness.ts (typeMultiplier).
export const BONUS = 1.2999999523162841796875
export const STAB = 1.2000000476837158203125
export const SHADOW_ATK = 1.2
export const SHADOW_DEF = 0.83333331

export interface DamageInput {
  power: number
  atk: number // attacker effective Attack stat
  def: number // defender effective Defense stat
  stab: boolean
  effectiveness: number // product over defender types (typeMultiplier)
}

// damage = ⌊ power × STAB × (atk/def) × eff × 0.5 × BONUS ⌋ + 1
export function pvpDamage({ power, atk, def, stab, effectiveness }: DamageInput): number {
  return Math.floor(power * (stab ? STAB : 1) * (atk / def) * effectiveness * 0.5 * BONUS) + 1
}

// Smallest attacker Attack stat that deals `targetDamage` (pvpoke's breakpoint solve).
export function breakpointAtk(power: number, def: number, stab: boolean, effectiveness: number, targetDamage: number): number {
  return ((targetDamage - 1) * def) / (power * (stab ? STAB : 1) * effectiveness * 0.5 * BONUS)
}
