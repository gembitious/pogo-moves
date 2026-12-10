/** @jsxImportSource preact */
import { useEffect, useMemo, useState } from 'preact/hooks'
import { POKEMON_TYPES, TYPE_COLORS, TYPE_TEXT, type PokemonType } from '@/lib/types'
import { fmt, localName, type Dictionary, type Locale } from '@/lib/i18n'
import type { PokemonEntry } from '@/lib/pokemonIndex'
import { teamDefense, teamOffense } from '@/lib/teamCoverage'
import { readTeamIds, writeTeamIds } from '@/lib/urlState'
import { usePokemonIndex } from '@/hooks/usePokemonIndex'
import { LoadError } from './LoadError'
import { PokeSprite } from './PokeSprite'
import { PokemonSearch } from './PokemonSearch'
import { TypeBadge } from './TypeBadge'
import { TypeIcon } from './TypeIcon'
import './TeamCoverage.css'

const MAX_TEAM = 6

interface Props {
  locale: Locale
  dict: Dictionary
}

// Effectiveness → cell class (deep weak / weak / neutral / resist / deep resist).
const effClass = (m: number) => (m >= 2.5 ? 'ec-2w' : m > 1.01 ? 'ec-w' : m < 0.4 ? 'ec-2r' : m < 0.99 ? 'ec-r' : 'ec-n')
const fmtMult = (m: number) => (Math.abs(m - 1) < 0.01 ? '' : m.toFixed(2).replace(/\.?0+$/, ''))

export default function TeamCoverage({ locale, dict }: Props) {
  const { index, error, load, request } = usePokemonIndex()
  const [ids, setIds] = useState<string[]>([])

  const name = (m: PokemonEntry) => localName(locale, m)

  useEffect(() => {
    load()
      .then((d) => {
        const restored = readTeamIds().filter((id) => d.byId.has(id))
        if (restored.length) setIds(restored.slice(0, MAX_TEAM))
      })
      .catch(() => {})
  }, [])

  const team = useMemo(
    () => (index ? ids.map((id) => index.byId.get(id)).filter((m): m is PokemonEntry => Boolean(m)) : []),
    [ids, index],
  )

  const add = (m: PokemonEntry) => {
    setIds((prev) => {
      if (prev.includes(m.id) || prev.length >= MAX_TEAM) return prev
      const next = [...prev, m.id]
      writeTeamIds(next)
      return next
    })
  }
  const remove = (id: string) => {
    setIds((prev) => {
      const next = prev.filter((x) => x !== id)
      writeTeamIds(next)
      return next
    })
  }

  const typesList = useMemo(() => team.map((m) => m.types), [team])
  const defense = useMemo(() => teamDefense(typesList), [typesList])
  const offense = useMemo(() => teamOffense(typesList), [typesList])
  const covered = POKEMON_TYPES.filter((t) => offense[t])
  const missed = POKEMON_TYPES.filter((t) => !offense[t])
  const shared = defense.filter((r) => r.weak >= 2)

  return (
    <div class="team">
      {team.length < MAX_TEAM && (
        <PokemonSearch list={index?.list} locale={locale} dict={dict} onSelect={add} onActivate={request} className="dex-search" />
      )}

      {team.length > 0 && (
        <ul class="team-chips">
          {team.map((m) => (
            <li key={m.id} class="team-chip">
              <PokeSprite mon={m} size={28} />
              <span class="team-chip-name static-text">{name(m)}</span>
              <button type="button" class="team-chip-x" onClick={() => remove(m.id)} aria-label={`${dict.search.clear} · ${name(m)}`}>
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      {team.length === 0 ? (
        error ? (
          <LoadError dict={dict} onRetry={request} />
        ) : (
          <div class="dex-empty">{dict.team.empty}</div>
        )
      ) : (
        <>
          {shared.length > 0 && (
            <div class="team-shared">
              <span class="team-shared-label">{dict.team.shared}</span>
              <ul class="team-badges">
                {shared.map((r) => (
                  <li key={r.type}>
                    <span
                      class="dex-type"
                      style={{ background: TYPE_COLORS[r.type], color: TYPE_TEXT[r.type] }}
                      title={fmt(dict.team.sharedTitle, { type: dict.type[r.type], n: r.weak })}
                    >
                      <TypeIcon type={r.type} size={16} dict={dict} />
                      {dict.type[r.type]} <strong>{r.weak}</strong>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div class="team-body">
            <section class="team-sec team-def">
              <h3>{dict.team.defense}</h3>
              <div class="team-grid-wrap scroll-hidden">
                <table class="cov">
                  <thead>
                    <tr>
                      <th class="cov-type" />
                      {team.map((m) => (
                        <th key={m.id} class="cov-mon" title={name(m)}>
                          <PokeSprite mon={m} size={28} />
                        </th>
                      ))}
                      <th class="cov-sum">{dict.team.weak}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {defense.map((r) => (
                      <tr key={r.type} class={r.weak >= 2 ? 'shared' : undefined}>
                        <th class="cov-type" scope="row">
                          <span class="cov-tlabel">
                            <TypeIcon type={r.type} size={20} dict={dict} title />
                            <span class="cov-tname">{dict.type[r.type]}</span>
                          </span>
                        </th>
                        {r.mults.map((m, i) => (
                          <td key={i} class="cov-cell" title={`${name(team[i])} · ${dict.type[r.type]} ×${+m.toFixed(2)}`}>
                            <span class={effClass(m)}>{fmtMult(m)}</span>
                          </td>
                        ))}
                        <td class={`cov-sum${r.weak >= 2 ? ' hot' : ''}`}>{r.weak || ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section class="team-sec team-off" aria-labelledby="team-off-h">
              <h3 id="team-off-h">
                {dict.team.offense}
                <span class="team-sec-note">{dict.team.stab}</span>
              </h3>
              <OffenseGroup kind="miss" title={dict.team.missed} types={missed} dict={dict} none={dict.team.missedNone} />
              <OffenseGroup kind="hit" title={dict.team.hit} types={covered} dict={dict} none={dict.team.hitNone} />
            </section>
          </div>
        </>
      )}
    </div>
  )
}

// One half of the offense readout: a labelled count, then the types as named badges.
function OffenseGroup({ kind, title, types, dict, none }: { kind: 'miss' | 'hit'; title: string; types: PokemonType[]; dict: Dictionary; none: string }) {
  return (
    <div class={`team-${kind}`}>
      <h4>
        {title}
        <span class={`team-n${types.length ? '' : ' zero'}`}>{types.length}</span>
      </h4>
      {types.length > 0 ? (
        <ul class="team-badges">
          {types.map((t) => (
            <li key={t}>
              <TypeBadge type={t} dict={dict} iconSize={kind === 'miss' ? 16 : 14} />
            </li>
          ))}
        </ul>
      ) : (
        <p class="team-none">{none}</p>
      )}
    </div>
  )
}
