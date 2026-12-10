/** @jsxImportSource preact */
import { useEffect, useMemo, useState } from 'preact/hooks'
import { POKEMON_TYPES, TYPE_COLORS, TYPE_TEXT, type PokemonType } from '@/lib/types'
import { typeMultiplier } from '@/lib/typeEffectiveness'
import { localName, type Dictionary, type Locale } from '@/lib/i18n'
import { resolveSpecies, type PokemonEntry } from '@/lib/pokemonIndex'
import { readCompareId, readSelectedId, writeCompareId, writeSelectedId } from '@/lib/urlState'
import { moveCount, moveCountTurns, type ChargedMove, type FastMove } from '@/lib/formulas'
import { chargedById, fastById } from '@/lib/moves'
import { usePokemonIndex } from '@/hooks/usePokemonIndex'
import { useLeague } from '@/hooks/useLeague'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { PokeSprite } from './PokeSprite'
import { PokemonSearch } from './PokemonSearch'
import { PokemonCompare } from './PokemonCompare'
import { IvChecker } from './IvChecker'
import { LeagueBar } from './LeagueBar'
import { LoadError } from './LoadError'
import { MoveRow } from './MoveRow'
import { TypeBadge } from './TypeBadge'
import { TypeIcon } from './TypeIcon'
import './PokemonExplorer.css'

// Where the page splits into a summary column and a moves column. Keep in step
// with the min-width media queries in PokemonExplorer.css and PokemonCompare.css.
const TWO_COLUMNS = '(min-width: 960px)'

interface Props {
  locale: Locale
  dict: Dictionary
}

export default function PokemonExplorer({ locale, dict }: Props) {
  const { index, error, load, request } = usePokemonIndex()
  const { league, ranks, pickLeague } = useLeague()
  const [pokeSel, setPokeSel] = useState<PokemonEntry | null>(null)
  const [pokeB, setPokeB] = useState<PokemonEntry | null>(null)
  const [addingB, setAddingB] = useState(false)
  const [showIv, setShowIv] = useState(false)
  const [showMu, setShowMu] = useState(false)
  const twoColumns = useMediaQuery(TWO_COLUMNS)

  const name = (m: { name: string; nameEn: string }) => localName(locale, m)

  // Load the roster up front (this page is all about it) + restore selection.
  useEffect(() => {
    load()
      .then((d) => {
        const sel = readSelectedId()
        const a = sel ? d.byId.get(sel) : undefined
        if (a) setPokeSel(a)
        const cmp = readCompareId()
        const b = cmp ? d.byId.get(cmp) : undefined
        if (b) {
          setPokeB(b)
          setAddingB(true)
        }
      })
      .catch(() => {})
  }, [])

  const selectPoke = (m: PokemonEntry) => {
    setPokeSel(m)
    writeSelectedId(m.id)
  }
  // Exit compare back to a single selection.
  const exitCompare = () => {
    setPokeB(null)
    setAddingB(false)
    writeCompareId(null)
  }
  const clearPoke = () => {
    setPokeSel(null)
    writeSelectedId(null)
    exitCompare()
  }
  const selectB = (m: PokemonEntry) => {
    setPokeB(m)
    writeCompareId(m.id)
  }
  // Drill from the compare card into a single mon's full detail.
  const focusMon = (m: PokemonEntry) => {
    exitCompare()
    selectPoke(m)
  }

  // Normalize stat bars against the actual roster max instead of a magic 300.
  const statMax = useMemo(() => {
    if (!index) return 300
    let max = 0
    for (const p of index.list) max = Math.max(max, p.atk, p.def, p.hp)
    return max || 300
  }, [index])

  const fastList = useMemo(
    () => (pokeSel ? pokeSel.fast.map((id) => fastById.get(id)).filter((m): m is FastMove => Boolean(m)) : []),
    [pokeSel],
  )
  const chargedList = useMemo(
    () => (pokeSel ? pokeSel.charged.map((id) => chargedById.get(id)).filter((m): m is ChargedMove => Boolean(m)) : []),
    [pokeSel],
  )
  // PvP-only subsets for the move-count matrix.
  const mcFast = useMemo(() => fastList.filter((m) => m.pvp), [fastList])
  const mcCharged = useMemo(() => chargedList.filter((m) => m.pvp), [chargedList])

  // Defensive matchups: each attacking type's effectiveness over the selected mon's
  // type(s) (GO has no immunities, so ×0 is a double resist).
  const matchups = useMemo(() => {
    const weak: { t: PokemonType; mult: number }[] = []
    const resist: { t: PokemonType; mult: number }[] = []
    if (pokeSel) {
      for (const t of POKEMON_TYPES) {
        const mult = typeMultiplier(t, pokeSel.types)
        if (mult > 1.01) weak.push({ t, mult })
        else if (mult < 0.99) resist.push({ t, mult })
      }
      // Order by the multiplier as displayed: the exact game floats make e.g. 1.6 × 0.39
      // a hair over a plain 0.625, and equal-looking chips should keep type order.
      const shown = (m: number) => Math.round(m * 1000)
      weak.sort((a, b) => shown(b.mult) - shown(a.mult))
      resist.sort((a, b) => shown(a.mult) - shown(b.mult))
    }
    return { weak, resist }
  }, [pokeSel])

  const family = useMemo(() => {
    if (!pokeSel?.family || !index) return []
    const fam = index.list.filter((p) => p.family === pokeSel.family)
    return fam.length > 1 ? fam.sort((a, b) => a.dex - b.dex || a.id.localeCompare(b.id)) : []
  }, [pokeSel, index])

  const rank = pokeSel && ranks ? ranks[pokeSel.id] ?? null : null
  const recommended = useMemo(() => new Set(rank?.moveset ?? []), [rank])

  const muRow = (label: string, kind: 'weak' | 'resist', chips: { t: PokemonType; mult: number }[]) =>
    chips.length > 0 && (
      <div class="mu-row">
        <span class={`mu-label ${kind}`}>{label}</span>
        <span class="mu-chips">
          {chips.map(({ t, mult }) => (
            <span key={t} class="mu-chip" style={{ background: TYPE_COLORS[t], color: TYPE_TEXT[t] }} title={`${dict.type[t]} ×${+mult.toFixed(2)}`}>
              <TypeIcon type={t} size={14} dict={dict} />×{+mult.toFixed(2)}
            </span>
          ))}
        </span>
      </div>
    )

  // pvpoke's best / worst matchups for the selected mon, as jump-to-species buttons.
  const opponents = (title: string, ids: string[]) =>
    ids.length > 0 && (
      <section>
        <h3>{title}</h3>
        <div class="dex-mu-row scroll-hidden">
          {ids.map((id) => {
            const o = index && resolveSpecies(index, id)
            return o ? (
              <button key={id} type="button" class="dex-mu-mon" onClick={() => selectPoke(o)} title={name(o)} aria-label={name(o)}>
                <PokeSprite mon={o} size={40} />
              </button>
            ) : null
          })}
        </div>
      </section>
    )

  // Show/hide: an outline .btn; the caret tells the state, aria-expanded says it.
  const disclosure = (open: boolean, toggle: () => void, label: string, src?: string) => (
    <button type="button" class="btn dex-toggle" aria-expanded={open} onClick={toggle}>
      {label}
      {src && <span class="dex-src-tag">{src}</span>}
      <span class="dex-caret" aria-hidden="true">
        {open ? '▴' : '▾'}
      </span>
    </button>
  )

  const evolution = pokeSel && family.length > 0 && (
    <div class="dex-evo" key="evo">
      <h3>{dict.pokemon.evolution}</h3>
      <div class="dex-evo-row scroll-hidden">
        {family.map((m) => (
          <button
            key={m.id}
            type="button"
            class="dex-evo-member"
            aria-current={m.id === pokeSel.id ? 'true' : undefined}
            onClick={() => selectPoke(m)}
            title={name(m)}
          >
            <PokeSprite mon={m} size={48} />
            <span class="static-text">{name(m)}</span>
          </button>
        ))}
      </div>
    </div>
  )

  const ivRank = pokeSel && (
    <div class="dex-iv" key="iv">
      {disclosure(showIv, () => setShowIv((v) => !v), dict.iv.title)}
      {showIv && <IvChecker base={{ atk: pokeSel.atk, def: pokeSel.def, hp: pokeSel.hp }} league={league} dict={dict} />}
    </div>
  )

  return (
    <div class="dex">
      <PokemonSearch list={index?.list} locale={locale} dict={dict} onSelect={selectPoke} className="dex-search" />
      <LeagueBar league={league} onPick={pickLeague} label={dict.common.league} />

      {addingB && !pokeB && (
        <PokemonSearch
          list={index?.list}
          locale={locale}
          dict={dict}
          onSelect={selectB}
          className="dex-search"
          placeholder={dict.pokemon.comparePlaceholder}
        />
      )}

      {pokeSel ? (
        pokeB ? (
          <PokemonCompare
            a={pokeSel}
            b={pokeB}
            league={league}
            ranks={ranks}
            locale={locale}
            dict={dict}
            onClose={exitCompare}
            onFocusMon={focusMon}
          />
        ) : (
          // Wide screens: a summary column, a hairline, then the moves column
          // (PokemonExplorer.css). Narrower: one column in the same order, so the
          // DOM order is the reading order at every width.
          <div class="dex-card dex-cols">
            <div class="dex-sum">
              <div class="dex-head">
                <div class="dex-title">
                  <h2 class="dex-name">
                    {name(pokeSel)} <span class="dex-num">#{pokeSel.dex}</span>
                  </h2>
                  <span class="dex-actions">
                    <button type="button" class="btn dex-cmp-btn" aria-pressed={addingB} onClick={() => setAddingB((v) => !v)}>
                      {dict.common.compare}
                    </button>
                    <button type="button" class="btn dex-clear" onClick={clearPoke} aria-label={dict.search.clear} title={dict.search.clear}>
                      ×
                    </button>
                  </span>
                </div>
                <div class="dex-body">
                  <PokeSprite mon={pokeSel} size={96} />
                  <div class="dex-id">
                    <div class="dex-types">
                      {pokeSel.types.map((t) => (
                        <TypeBadge key={t} type={t} dict={dict} />
                      ))}
                      {pokeSel.shadow && <span class="dex-shadow" title="×1.2 ATK / ×0.83 DEF">{dict.pokemon.shadow}</span>}
                    </div>
                    {rank && (
                      <span class="dex-score" title={`pvpoke ${league.toUpperCase()}`}>
                        {league.toUpperCase()} {rank.score} <span class="dex-src-tag">pvpoke</span>
                      </span>
                    )}
                    <div class="dex-stats">
                      {([['atk', pokeSel.atk], ['def', pokeSel.def], ['hp', pokeSel.hp]] as const).map(([k, v]) => (
                        <div key={k} class="dex-stat">
                          <span class="dex-stat-k">{dict.pokemon[k]}</span>
                          <span class="dex-bar">
                            <span class="dex-bar-fill" style={{ width: `${Math.min(100, (v / statMax) * 100)}%` }} />
                          </span>
                          <span class="dex-stat-v">{v}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {(matchups.weak.length > 0 || matchups.resist.length > 0) && (
                <div class="dex-matchups">
                  {muRow(dict.pokemon.weak, 'weak', matchups.weak)}
                  {muRow(dict.pokemon.resist, 'resist', matchups.resist)}
                </div>
              )}

              {/* In the summary column evolution comes before the IV rank, whose open
                  table would push it far down; in one column the IV button keeps its
                  old place above it. Keyed, so an open checker keeps its input. */}
              {twoColumns ? [evolution, ivRank] : [ivRank, evolution]}
            </div>

            <div class="dex-main">
              <div class="dex-moves">
                <section>
                  <h3>{dict.nav.fast}</h3>
                  {fastList.map((m) => (
                    <MoveRow key={m.id} category="fast" move={m} locale={locale} dict={dict} recommended={recommended.has(m.id)} stats />
                  ))}
                </section>
                <section>
                  <h3>{dict.nav.charged}</h3>
                  {chargedList.map((m) => (
                    <MoveRow key={m.id} category="charged" move={m} locale={locale} dict={dict} recommended={recommended.has(m.id)} stats />
                  ))}
                </section>
              </div>

              {mcFast.length > 0 && mcCharged.length > 0 && (
                <div class="dex-mc">
                  <h3>{dict.pokemon.moveCount}</h3>
                  <div class="dex-mc-wrap scroll-hidden">
                    <table class="mc">
                      <thead>
                        <tr>
                          <td class="mc-corner" />
                          {mcFast.map((f) => (
                            <th key={f.id} scope="col" title={name(f)} aria-label={name(f)}>
                              <span class="mc-ic" style={{ background: TYPE_COLORS[f.type] }}>
                                <TypeIcon type={f.type} size={15} dict={dict} />
                              </span>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {mcCharged.map((c) => (
                          <tr key={c.id}>
                            <th scope="row" class="mc-cname">
                              <span class="mc-ic sm" style={{ background: TYPE_COLORS[c.type] }}>
                                <TypeIcon type={c.type} size={13} dict={dict} />
                              </span>
                              <span class="static-text">{name(c)}</span>
                            </th>
                            {mcFast.map((f) => (
                              <td key={f.id} class="num" title={`${moveCountTurns(f.pvp!, c.pvp!) * 0.5}s`}>
                                {moveCount(f.pvp!, c.pvp!)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {rank && (rank.matchups.length > 0 || rank.counters.length > 0) && (
                <div class="dex-mu-wrap">
                  {disclosure(showMu, () => setShowMu((v) => !v), dict.pokemon.matchups, 'pvpoke')}
                  {showMu && (
                    <div class="dex-mu">
                      {opponents(dict.pokemon.beats, rank.matchups)}
                      {opponents(dict.pokemon.losesTo, rank.counters)}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )
      ) : error ? (
        <LoadError dict={dict} onRetry={request} />
      ) : (
        <div class="dex-empty">{dict.pokemon.empty}</div>
      )}
    </div>
  )
}
