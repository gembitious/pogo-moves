/** @jsxImportSource preact */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { POKEMON_TYPES, TYPE_COLORS, TYPE_TEXT, type MoveCategory, type MoveMode, type PokemonType } from '@/lib/types'
import { buildPoints } from '@/lib/moveChart'
import { getChartConfig } from '@/lib/chartConfig'
import { plotRect } from '@/lib/chartLayout'
import { localName, type Dictionary, type Locale } from '@/lib/i18n'
import { MOVE_REFS, SHADOW_ONLY_MOVES } from '@/lib/moves'
import { usersOf, type PokemonEntry } from '@/lib/pokemonIndex'
import { chartPageHref, moveHref, typeIconSrc } from '@/lib/routes'
import { readMoveId, readSelectedId, writeMoveId, writeSelectedId } from '@/lib/urlState'
import { useElementSize } from '@/hooks/useElementSize'
import { usePokemonIndex } from '@/hooks/usePokemonIndex'
import { useZoomPan } from '@/hooks/useZoomPan'
import { MoveChart } from './MoveChart'
import { MoveList } from './MoveList'
import { MovePanel } from './MovePanel'
import { PokeSprite } from './PokeSprite'
import { PokemonSearch } from './PokemonSearch'
import './MoveExplorer.css'

const CATEGORIES: readonly MoveCategory[] = ['fast', 'charged'] // in the switch's order

interface Props {
  category: MoveCategory
  locale: Locale
  dict: Dictionary
}

// A move category's page: a control row (fast/charged page switch, PvP/PvE,
// chart/list), a type filter row, the move scatter (or list), a Pokémon search
// that highlights a species' moves, and the move panel. Owns the selection state
// (URL-backed); MoveChart / MoveList / MovePanel draw it.
export default function MoveExplorer({ category, locale, dict }: Props) {
  const [mode, setMode] = useState<MoveMode>('pvp')
  const [selected, setSelected] = useState<Set<PokemonType>>(new Set())
  const [view, setView] = useState<'chart' | 'list'>('chart')
  const [picked, setPicked] = useState<string | null>(null) // move with its panel open
  const [pokeSel, setPokeSel] = useState<PokemonEntry | null>(null)
  // The index loads on demand (search focus, an open move panel, or a restored selection).
  const { index, error: loadErr, load, request } = usePokemonIndex()

  // The chart fills whatever space its container is given (no fixed aspect ratio).
  // Zoom re-clusters at scale, so dense regions spread apart and become tappable.
  const wrapRef = useRef<HTMLDivElement>(null)
  const size = useElementSize(wrapRef)
  const plot = useMemo(() => plotRect(size), [size])
  const zoom = useZoomPan(wrapRef, plot, view === 'chart')
  const cfg = useMemo(() => getChartConfig(category, mode, dict.move.energy), [category, mode, dict])
  useEffect(zoom.reset, [cfg]) // a new domain starts unzoomed

  const allPoints = useMemo(() => buildPoints(MOVE_REFS[category], mode, dict, locale), [category, mode, dict, locale])
  const points = useMemo(
    () => allPoints.filter((p) => selected.size === 0 || selected.has(p.type)),
    [allPoints, selected],
  )

  const openPanel = (id: string) => {
    setPicked(id)
    writeMoveId(id)
  }
  const closePanel = () => {
    setPicked(null)
    writeMoveId(null)
  }

  // Restore selection (?p= / localStorage) and an open move panel (?m=) on mount.
  // A restored panel doesn't eagerly load the roster — the panel reveals (and loads)
  // the Pokémon list on demand; only a restored Pokémon selection needs the index now.
  useEffect(() => {
    const sel = readSelectedId()
    const mv = readMoveId()
    if (mv) setPicked(mv)
    if (sel)
      load()
        .then((d) => {
          const m = d.byId.get(sel)
          if (m) setPokeSel(m)
        })
        .catch(() => {})
  }, [])

  const pickedPoint = useMemo(
    () => (picked ? allPoints.find((p) => p.id === picked) ?? null : null),
    [picked, allPoints],
  )
  const pickedMons = useMemo(() => (picked && index ? usersOf(index, picked) : null), [picked, index])

  const selectPoke = (m: PokemonEntry) => {
    setPokeSel(m)
    writeSelectedId(m.id)
  }
  const clearPoke = () => {
    setPokeSel(null)
    writeSelectedId(null)
  }
  const highlight = useMemo(
    () => (pokeSel ? new Set(category === 'fast' ? pokeSel.fast : pokeSel.charged) : null),
    [pokeSel, category],
  )
  const moveOpts = useMemo(() => allPoints.map((p) => ({ id: p.id, label: p.label, type: p.type })), [allPoints])

  const toggleType = (t: PokemonType) =>
    setSelected((prev) => {
      const next = new Set(prev)
      next.has(t) ? next.delete(t) : next.add(t)
      return next
    })

  // The type row scrolls sideways on phones; a fade on its right edge says there
  // is more, and goes away once the row is scrolled to its end (or fits).
  const filterRef = useRef<HTMLDivElement>(null)
  const [moreRight, setMoreRight] = useState(false)
  const checkMoreRight = () => {
    const el = filterRef.current
    if (el) setMoreRight(el.scrollWidth - el.scrollLeft - el.clientWidth > 1)
  }
  useEffect(() => {
    const el = filterRef.current
    if (!el) return
    checkMoreRight()
    const ro = new ResizeObserver(checkMoreRight)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return (
    <div class="explorer">
      <div class="toolbar">
        <div class="toolbar-top">
          {pokeSel ? (
            <div class="poke-search">
              <div class="poke-sel">
                <PokeSprite mon={pokeSel} size={24} />
                <span class="poke-sel-name static-text">{localName(locale, pokeSel)}</span>
                <button class="poke-sel-x" onClick={clearPoke} aria-label={dict.search.clear}>
                  ×
                </button>
              </div>
            </div>
          ) : (
            <PokemonSearch
              list={index?.list}
              moves={moveOpts}
              onSelectMove={openPanel}
              placeholder={dict.search.placeholderAll}
              locale={locale}
              dict={dict}
              onSelect={selectPoke}
              onActivate={request}
            />
          )}
          <div class="ctl-row">
            {/* The two charts are separate pages, so this switch is a pair of links. */}
            <nav class="seg" aria-label={dict.explorer.category}>
              {CATEGORIES.map((c) => (
                <a
                  key={c}
                  href={chartPageHref(locale, c) + (pokeSel ? `?p=${pokeSel.id}` : '')}
                  aria-current={c === category ? 'page' : undefined}
                >
                  {dict.explorer[c]}
                </a>
              ))}
            </nav>
            {category === 'charged' && (
              <div class="seg" role="group" aria-label={dict.explorer.mode}>
                {(['pvp', 'pve'] as const).map((m) => (
                  <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>
                    {m === 'pvp' ? 'PvP' : 'PvE'}
                  </button>
                ))}
              </div>
            )}
            <div class="seg ctl-view" role="group" aria-label={dict.explorer.view}>
              {(['chart', 'list'] as const).map((v) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>
                  {dict.common[v]}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div
          class={`type-filter scroll-hidden${moreRight ? ' more' : ''}`}
          role="group"
          aria-label={dict.explorer.typeFilter}
          ref={filterRef}
          onScroll={checkMoreRight}
        >
          {/* Each button is a full-height tap target; the inner span is what shows. */}
          <button type="button" class="type-btn type-all" onClick={() => setSelected(new Set())}>
            <span>{dict.common.allType}</span>
          </button>
          {POKEMON_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              class={`type-btn${selected.size > 0 && !selected.has(t) ? ' off' : ''}`}
              aria-pressed={selected.has(t)}
              onClick={() => toggleType(t)}
            >
              <span style={{ background: TYPE_COLORS[t], color: TYPE_TEXT[t] }}>
                <img src={typeIconSrc(t)} width={18} height={18} alt="" />
                {dict.type[t]}
              </span>
            </button>
          ))}
        </div>
        {view === 'chart' && (
          <div class="legend">
            {cfg.curves.map((c) => (
              <span key={c.label} class="legend-item">
                <span class="legend-swatch" style={{ background: c.color }} />
                {c.label}
              </span>
            ))}
          </div>
        )}
      </div>

      <div class="chart" ref={wrapRef} style={view === 'chart' ? { touchAction: 'none' } : undefined} {...zoom.handlers}>
        {view === 'list' ? (
          <MoveList points={points} highlight={highlight} xLabel={cfg.xLabel} yLabel={cfg.yLabel} dict={dict} onPick={openPanel} />
        ) : plot.width > 0 && plot.height > 0 ? (
          <MoveChart
            points={points}
            cfg={cfg}
            size={size}
            plot={plot}
            zoom={zoom}
            highlight={highlight}
            locale={locale}
            dict={dict}
            onPick={openPanel}
          />
        ) : null}
      </div>

      {pickedPoint && (
        <MovePanel
          point={pickedPoint}
          mons={pickedMons}
          loading={!index}
          loadErr={loadErr}
          shadowLocked={SHADOW_ONLY_MOVES.has(pickedPoint.id)}
          locale={locale}
          dict={dict}
          detailHref={moveHref(locale, pickedPoint.id)}
          onRetry={request}
          onShowMons={request}
          onClose={closePanel}
        />
      )}
    </div>
  )
}
