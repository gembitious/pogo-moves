/** @jsxImportSource preact */
import { useEffect, useMemo, useState } from 'preact/hooks'
import { TYPE_COLORS } from '@/lib/types'
import { localName, type Dictionary, type Locale } from '@/lib/i18n'
import type { PokemonEntry } from '@/lib/pokemonIndex'
import type { League } from '@/lib/leagues'
import type { Rankings } from '@/lib/rankings'
import type { ChargedMove, FastMove } from '@/lib/formulas'
import { leagueBuild } from '@/lib/ivRank'
import { chargedById, fastById } from '@/lib/moves'
import { breakpointAtk, pvpDamage, SHADOW_ATK, SHADOW_DEF } from '@/lib/damage'
import { typeMultiplier } from '@/lib/typeEffectiveness'
import { MoveRow } from './MoveRow'
import { PokeSprite } from './PokeSprite'
import { TypeBadge } from './TypeBadge'
import { TypeIcon } from './TypeIcon'
import './PokemonCompare.css'

interface Props {
  a: PokemonEntry
  b: PokemonEntry
  league: League
  ranks: Rankings | null
  locale: Locale
  dict: Dictionary
  onClose: () => void
  onFocusMon: (m: PokemonEntry) => void
}

// Side-by-side comparison of two Pokémon: types, league score, stats (mirrored
// bars meeting at the centre label), and full movesets with the ★ recommended set.
export function PokemonCompare({ a, b, league, ranks, locale, dict, onClose, onFocusMon }: Props) {
  // Scale the bars to the pair's own peak stat so the head-to-head fills the width
  // (the single-mon view uses the whole-roster max, which would shrink these).
  const pairMax = Math.max(a.atk, a.def, a.hp, b.atk, b.def, b.hp) || 1
  const name = (m: { name: string; nameEn: string }) => localName(locale, m)
  const scoreOf = (m: PokemonEntry) => ranks?.[m.id]?.score ?? null
  const fastOf = (m: PokemonEntry) => m.fast.map((id) => fastById.get(id)).filter((x): x is FastMove => Boolean(x))
  const chargedOf = (m: PokemonEntry) => m.charged.map((id) => chargedById.get(id)).filter((x): x is ChargedMove => Boolean(x))

  // Rank-1-build stats for the fast-move breakpoint readout (recomputes per league).
  const buildA = useMemo(() => leagueBuild(a.atk, a.def, a.hp, league), [a, league])
  const buildB = useMemo(() => leagueBuild(b.atk, b.def, b.hp, league), [b, league])
  // Shadow toggle (×1.2 atk / ×0.833 def) per shadow-eligible mon — feeds breakpoints.
  const [shA, setShA] = useState(false)
  const [shB, setShB] = useState(false)
  useEffect(() => setShA(false), [a.id])
  useEffect(() => setShB(false), [b.id])
  // Each mon's PvP fast move (recommended first, else its first).
  const fastMoveOf = (m: PokemonEntry) => {
    const list = fastOf(m).filter((mv) => mv.pvp)
    const rec = ranks?.[m.id]?.moveset?.[0]
    return list.find((mv) => mv.id === rec) ?? list[0] ?? null
  }

  const bpRow = (atk: PokemonEntry, def: PokemonEntry, atkBuild: { atk: number }, defBuild: { def: number }, atkShadow: boolean, defShadow: boolean) => {
    const fm = fastMoveOf(atk)
    if (!fm?.pvp?.power) return null // status fast moves (Splash/Yawn/0-power) have no breakpoint
    const stab = atk.types.includes(fm.type)
    const eff = typeMultiplier(fm.type, def.types)
    const atkStat = atkBuild.atk * (atkShadow ? SHADOW_ATK : 1)
    const defStat = defBuild.def * (defShadow ? SHADOW_DEF : 1)
    const dmg = pvpDamage({ power: fm.pvp.power, atk: atkStat, def: defStat, stab, effectiveness: eff })
    const nextAtk = breakpointAtk(fm.pvp.power, defStat, stab, eff, dmg + 1)
    const ec = eff > 1.01 ? ' se' : eff < 0.99 ? ' res' : ''
    return (
      <div class="cmp-bp-row" key={atk.id}>
        <span class="mv-type sm" style={{ background: TYPE_COLORS[fm.type] }}>
          <TypeIcon type={fm.type} size={13} dict={dict} />
        </span>
        <span class="cmp-bp-lbl static-text">
          {atkShadow && <span class="cmp-bp-sh">S</span>}
          {name(atk)} <span class="cmp-bp-arrow">→</span> {name(def)}
          {defShadow && <span class="cmp-bp-sh">S</span>}
        </span>
        <span class={`cmp-bp-dmg${ec}`}>{dmg}</span>
        <span class="cmp-bp-next">
          {dict.pokemon.nextBp} {dict.pokemon.atk} {Math.ceil(nextAtk)} <small>({Math.round(atkStat)})</small>
        </span>
      </div>
    )
  }

  const head = (m: PokemonEntry, other: PokemonEntry) => {
    const sc = scoreOf(m)
    const oc = scoreOf(other)
    return (
      <div class="cmp-head">
        <button type="button" class="cmp-focus" onClick={() => onFocusMon(m)} title={name(m)} aria-label={name(m)}>
          <PokeSprite mon={m} size={72} />
        </button>
        <div class="cmp-name static-text">
          {name(m)} <span class="dex-num">#{m.dex}</span>
        </div>
        <div class="cmp-types">
          {m.types.map((t) => (
            <TypeBadge key={t} type={t} dict={dict} iconSize={15} />
          ))}
        </div>
        {sc != null && (
          <span class={`dex-score${oc != null && sc > oc ? ' win' : ''}`} title={`pvpoke ${league.toUpperCase()}`}>
            {league.toUpperCase()} {sc}
          </span>
        )}
      </div>
    )
  }

  const stat = (k: 'atk' | 'def' | 'hp') => {
    const va = a[k]
    const vb = b[k]
    return (
      <div class="cmp-stat" key={k}>
        <span class={`cmp-v l${va > vb ? ' win' : ''}`}>{va}</span>
        <span class="cmp-bar l">
          <span class="cmp-fill" style={{ width: `${(va / pairMax) * 100}%` }} />
        </span>
        <span class="cmp-k">{dict.pokemon[k]}</span>
        <span class="cmp-bar r">
          <span class="cmp-fill" style={{ width: `${(vb / pairMax) * 100}%` }} />
        </span>
        <span class={`cmp-v r${vb > va ? ' win' : ''}`}>{vb}</span>
      </div>
    )
  }

  const movesCol = (m: PokemonEntry) => {
    const rec = new Set(ranks?.[m.id]?.moveset ?? [])
    const shared = { locale, dict, iconSize: 14 }
    return (
      <div class="cmp-moves-col">
        {/* whose moves: on wide screens the heads are in the other column */}
        <h3 class="cmp-moves-name static-text">{name(m)}</h3>
        <h4>{dict.nav.fast}</h4>
        {fastOf(m).map((mv) => (
          <MoveRow key={mv.id} category="fast" move={mv} recommended={rec.has(mv.id)} {...shared} />
        ))}
        <h4>{dict.nav.charged}</h4>
        {chargedOf(m).map((mv) => (
          <MoveRow key={mv.id} category="charged" move={mv} recommended={rec.has(mv.id)} {...shared} />
        ))}
      </div>
    )
  }

  const breakpoints = (() => {
    const rows = [bpRow(a, b, buildA, buildB, shA, shB), bpRow(b, a, buildB, buildA, shB, shA)]
    if (!rows[0] && !rows[1]) return null // both mons have only status fast moves
    return (
      <div class="cmp-bp">
        <h4>
          {dict.pokemon.breakpoint} <span class="cmp-bp-note">{league.toUpperCase()} · {dict.pokemon.rank1}</span>
        </h4>
        {(a.shadow || b.shadow) && (
          <div class="cmp-bp-shadow">
            <span class="cmp-bp-shadow-lbl">{dict.pokemon.shadow}</span>
            {/* independent on/off switches, drawn as segment cells */}
            <div class="seg" role="group" aria-label={dict.pokemon.shadow}>
              {a.shadow && (
                <button type="button" aria-pressed={shA} onClick={() => setShA((v) => !v)} title={name(a)}>
                  <span class="static-text">{name(a)}</span>
                </button>
              )}
              {b.shadow && (
                <button type="button" aria-pressed={shB} onClick={() => setShB((v) => !v)} title={name(b)}>
                  <span class="static-text">{name(b)}</span>
                </button>
              )}
            </div>
          </div>
        )}
        {rows[0]}
        {rows[1]}
      </div>
    )
  })()

  // Same frame as the single view (.dex-cols, PokemonExplorer.css): on wide
  // screens the head-to-head sits in the summary column and the two movesets
  // fill the column beside it; narrower, one column in this order.
  return (
    <div class="dex-card cmp dex-cols">
      <div class="cmp-sum">
        <div class="cmp-topbar">
          <h2 class="cmp-tag">{dict.common.compare}</h2>
          <button type="button" class="btn dex-clear" onClick={onClose} aria-label={dict.panel.close} title={dict.panel.close}>
            ×
          </button>
        </div>
        <div class="cmp-grid">
          {head(a, b)}
          {head(b, a)}
        </div>
        <div class="cmp-stats">{(['atk', 'def', 'hp'] as const).map((k) => stat(k))}</div>
        {breakpoints}
      </div>

      <div class="cmp-main">
        <div class="cmp-grid cmp-moves">
          {movesCol(a)}
          {movesCol(b)}
        </div>
      </div>
    </div>
  )
}
