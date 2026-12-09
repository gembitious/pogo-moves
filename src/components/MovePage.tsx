/** @jsxImportSource preact */
import { useEffect, useMemo, useState } from 'preact/hooks'
import { TYPE_COLORS, TYPE_TEXT } from '@/lib/types'
import { fmt, localName, type Dictionary, type Locale } from '@/lib/i18n'
import type { ChargedMove, FastMove } from '@/lib/formulas'
import { bestStatLines, type MoveRef } from '@/lib/moveStats'
import { resolveSpecies, usersOf, type PokemonEntry } from '@/lib/pokemonIndex'
import { readMoveId, writeMoveId } from '@/lib/urlState'
import { usePokemonIndex } from '@/hooks/usePokemonIndex'
import { useLeague } from '@/hooks/useLeague'
import { LeagueBar } from './LeagueBar'
import { LoadError } from './LoadError'
import { PokeCard } from './PokeCard'
import { PokemonSearch, type MoveOption } from './PokemonSearch'
import { TypeIcon } from './TypeIcon'

interface Props {
  locale: Locale
  dict: Dictionary
  fast: FastMove[]
  charged: ChargedMove[]
}

export default function MovePage({ locale, dict, fast, charged }: Props) {
  const [sel, setSel] = useState<MoveRef | null>(null)
  const { index, error, request } = usePokemonIndex()
  const { league, ranks, pickLeague } = useLeague()

  const name = (m: { name: string; nameEn: string }) => localName(locale, m)

  // id -> {move, category} for selection + ?m= restore (fast/charged ids are distinct).
  const byId = useMemo(() => {
    const m = new Map<string, MoveRef>()
    for (const mv of fast) m.set(mv.id, { move: mv, category: 'fast' })
    for (const mv of charged) m.set(mv.id, { move: mv, category: 'charged' })
    return m
  }, [fast, charged])

  const moveOpts = useMemo<MoveOption[]>(
    () => [...byId.values()].map(({ move }) => ({ id: move.id, label: name(move), type: move.type })),
    [byId, locale],
  )

  useEffect(() => {
    request()
    const m = readMoveId()
    if (m && byId.has(m)) setSel(byId.get(m)!)
  }, [])

  const pick = (id: string) => {
    const p = byId.get(id)
    if (!p) return
    setSel(p)
    writeMoveId(id)
  }

  // Same wording as the chart tooltip (PvP first; PvE for PvE-only moves).
  const lines = useMemo(() => (sel ? bestStatLines(sel, dict) : null), [sel, dict])

  const users = useMemo(() => (sel && index ? usersOf(index, sel.move.id) : null), [sel, index])

  // Pokémon whose recommended (pvpoke) moveset for this league includes this move.
  const recFor = useMemo(() => {
    if (!sel || !index || !ranks) return null
    const out: { mon: PokemonEntry; score: number }[] = []
    for (const id in ranks) {
      if (!ranks[id].moveset.includes(sel.move.id)) continue
      const mon = resolveSpecies(index, id)
      if (mon) out.push({ mon, score: ranks[id].score })
    }
    return out.sort((a, b) => b.score - a.score)
  }, [sel, index, ranks])

  return (
    <div class="movepage">
      <PokemonSearch
        list={undefined}
        moves={moveOpts}
        onSelectMove={pick}
        onSelect={() => {}}
        placeholder={dict.search.placeholderMove}
        locale={locale}
        dict={dict}
        className="dex-search"
      />

      {sel && lines ? (
        <div class="mv-detail">
          <header class="mv-detail-head" style={{ borderColor: TYPE_COLORS[sel.move.type] }}>
            <span class="mv-detail-ic" style={{ background: TYPE_COLORS[sel.move.type] }}>
              <TypeIcon type={sel.move.type} size={22} dict={dict} />
            </span>
            <div class="mv-detail-id">
              <h2 class="static-text">{name(sel.move)}</h2>
              <div class="mv-detail-tags">
                <span class="mv-cat" style={{ background: TYPE_COLORS[sel.move.type], color: TYPE_TEXT[sel.move.type] }}>
                  {dict.type[sel.move.type]}
                </span>
                <span class="mv-cat ghost">{sel.category === 'fast' ? dict.nav.fast : dict.nav.charged}</span>
              </div>
            </div>
          </header>

          <div class="mv-detail-stats">
            {lines.map((line, i) => (
              <span key={i}>{line}</span>
            ))}
          </div>

          <section class="mv-sec">
            <div class="mv-sec-head">
              <h3>{dict.panel.usedBy}</h3>
              {users && <span class="panel-count">{fmt(dict.panel.count, { n: users.length })}</span>}
            </div>
            {!index ? (
              error ? (
                <LoadError dict={dict} onRetry={request} />
              ) : (
                <div class="mv-msg">{dict.panel.loading}</div>
              )
            ) : users && users.length > 0 ? (
              <div class="poke-grid scroll-hidden">
                {users.map((m) => (
                  <PokeCard key={m.id} mon={m} locale={locale} />
                ))}
              </div>
            ) : (
              <div class="mv-msg">{dict.panel.none}</div>
            )}
          </section>

          <section class="mv-sec">
            <div class="mv-sec-head">
              <h3>{dict.move.recBy}</h3>
              <LeagueBar league={league} onPick={pickLeague} />
            </div>
            {!ranks ? (
              <div class="mv-msg">{dict.panel.loading}</div>
            ) : recFor && recFor.length > 0 ? (
              <div class="poke-grid scroll-hidden">
                {recFor.map(({ mon, score }) => (
                  <PokeCard key={`${mon.id}-${score}`} mon={mon} locale={locale} score={score} />
                ))}
              </div>
            ) : (
              <div class="mv-msg">{dict.panel.none}</div>
            )}
          </section>
        </div>
      ) : (
        <div class="dex-empty">{dict.move.empty}</div>
      )}
    </div>
  )
}
