/** @jsxImportSource preact */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { TYPE_COLORS, TYPE_TEXT, type PokemonType } from '@/lib/types'
import type { ChartConfig } from '@/lib/chartConfig'
import {
  bloomClusters,
  clusterPoints,
  curvePath,
  layoutMarks,
  placeLabels,
  projection,
  type Cluster,
  type Plot,
  type Size,
} from '@/lib/chartLayout'
import type { Dictionary, Locale } from '@/lib/i18n'
import type { Point } from '@/lib/moveChart'
import type { ZoomPan } from '@/hooks/useZoomPan'
import './MoveChart.css'

interface Props {
  points: Point[]
  cfg: ChartConfig
  size: Size // chart container, px
  plot: Plot // plot area inside it
  zoom: ZoomPan
  highlight: Set<string> | null // a selected Pokémon's moves; the rest dim
  locale: Locale
  dict: Dictionary
  onPick: (id: string) => void
}

const HOVER_LINGER = 90 // ms a tooltip survives the pointer leaving its chip
const POP_LINGER = 140 // ms to travel from a cluster glyph into its popover
const stat = (lines: string[]) => lines.map((line, i) => <span key={i}>{line}</span>)

// Hybrid cluster glyph: a small cluster (≤3) shows its individual type-colored dots
// so each move stays visible; a denser cluster collapses to a type-composition pie
// (wedge per type, sized by share) with a count badge. Either way the contents are
// readable at a glance — no opaque "+N".
function ClusterGlyph({ pts }: { pts: Point[] }) {
  const n = pts.length
  if (n <= 3) {
    const spots = n === 2 ? [[8, 12], [16, 12]] : [[12, 7], [7, 16], [17, 16]]
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {pts.map((p, i) => (
          <circle key={p.id} cx={spots[i][0]} cy={spots[i][1]} r={5.5} fill={TYPE_COLORS[p.type]} stroke="#00000077" stroke-width={1} />
        ))}
      </svg>
    )
  }
  const counts = new Map<PokemonType, number>()
  for (const p of pts) counts.set(p.type, (counts.get(p.type) ?? 0) + 1)
  const segs = [...counts.entries()].sort((a, b) => b[1] - a[1])
  const cx = 11
  const cy = 11
  const r = 10
  let a0 = -Math.PI / 2
  const wedges = segs.map(([type, cnt]) => {
    const a1 = a0 + (cnt / n) * Math.PI * 2
    const d = `M${cx} ${cy} L${(cx + r * Math.cos(a0)).toFixed(2)} ${(cy + r * Math.sin(a0)).toFixed(2)} A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${(cx + r * Math.cos(a1)).toFixed(2)} ${(cy + r * Math.sin(a1)).toFixed(2)} Z`
    a0 = a1
    return { type, d }
  })
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {segs.length === 1 ? (
        <circle cx={cx} cy={cy} r={r} fill={TYPE_COLORS[segs[0][0]]} />
      ) : (
        wedges.map((wg) => <path key={wg.type} d={wg.d} fill={TYPE_COLORS[wg.type]} />)
      )}
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#00000055" stroke-width={1} />
      <circle cx={19} cy={5} r={6.5} fill="#02222e" stroke="#8ecae6" stroke-width={1} />
      <text x={19} y={5} fill="#ffffff" font-size={8} font-weight={700} text-anchor="middle" dominant-baseline="central">
        {n}
      </text>
    </svg>
  )
}

// The moves inside a collapsed cluster: a pick list plus the spec of the hovered
// row (the top one by default). Mount it keyed by cluster so that resets per cluster.
function ClusterPopover(props: { cluster: Cluster<Point>; onPick: (id: string) => void; onEnter: () => void; onLeave: () => void }) {
  const { cluster: c, onPick, onEnter, onLeave } = props
  const [hovered, setHovered] = useState<string | null>(null)
  const sorted = [...c.pts].sort((a, b) => b.y - a.y || b.x - a.x)
  const active = sorted.find((p) => p.id === hovered) ?? sorted[0]
  return (
    <div
      class="cluster-pop"
      style={{ left: `${c.cx}px`, top: `${c.cy}px` }}
      onPointerEnter={(e) => e.pointerType === 'mouse' && onEnter()}
      onPointerLeave={(e) => e.pointerType === 'mouse' && onLeave()}
    >
      <div class="cluster-pop-list scroll-hidden">
        {sorted.map((p) => (
          <button
            key={p.id}
            class={`cluster-pop-item${p.id === active.id ? ' active' : ''}`}
            onMouseEnter={() => setHovered(p.id)}
            onFocus={() => setHovered(p.id)}
            onClick={() => onPick(p.id)}
          >
            <span class="cluster-pop-dot" style={{ background: TYPE_COLORS[p.type] }} />
            <span class="static-text">{p.label}</span>
          </button>
        ))}
      </div>
      <div class="cluster-pop-foot">
        <strong>{active.label}</strong>
        {stat(active.lines)}
      </div>
    </div>
  )
}

// The move scatter: grid, iso-value curves and one mark per move — a dot (with a
// label where it fits) or, where moves overlap on screen, a cluster glyph that
// opens a popover. Rendered as children of the chart container; the geometry comes
// from lib/chartLayout, the zoom state from useZoomPan.
export function MoveChart({ points, cfg, size, plot, zoom, highlight, locale, dict, onPick }: Props) {
  const { w, h } = size
  const { view, dragged } = zoom
  const [hover, setHover] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null) // open cluster's key

  const to = useMemo(() => projection(cfg, plot, view), [cfg, plot, view])
  const clusters = useMemo(() => clusterPoints(points, to, plot), [points, to, plot])
  const bloom = useMemo(() => bloomClusters(clusters, plot), [clusters, plot])
  const { dots, glyphs } = useMemo(() => layoutMarks(clusters, bloom), [clusters, bloom])
  // Hover / selection still labels any point on demand.
  const labeledIds = useMemo(() => placeLabels(clusters, locale === 'ko' ? 12 : 7), [clusters, locale])
  const curves = useMemo(() => cfg.curves.map((c) => ({ ...c, d: curvePath(c.fn, cfg, to) })), [cfg, to])

  const leaveTimer = useRef<ReturnType<typeof setTimeout>>()
  const enter = (id: string) => {
    clearTimeout(leaveTimer.current)
    setHover(id)
  }
  const leave = (id: string) => {
    leaveTimer.current = setTimeout(() => setHover((cur) => (cur === id ? null : cur)), HOVER_LINGER)
  }
  // Cluster popover: opens on hover (mouse) or tap (touch); a short close delay lets
  // the pointer travel from the glyph into the popover without it snapping shut.
  const popTimer = useRef<ReturnType<typeof setTimeout>>()
  const openCluster = (key: string) => {
    clearTimeout(popTimer.current)
    setExpanded(key)
  }
  const closeClusterSoon = () => {
    popTimer.current = setTimeout(() => setExpanded(null), POP_LINGER)
  }
  // Was the pressed cluster's popover already open before this press? A press focuses
  // the glyph, which opens the popover — so the click that follows must only close a
  // popover that predates it, or a tap would open and instantly re-close it.
  const openBeforePress = useRef(false)
  const clickCluster = (key: string, e: MouseEvent) => {
    if (dragged.current) return
    const wasOpen = e.detail === 0 ? expanded === key : openBeforePress.current // detail 0 = keyboard
    if (wasOpen) setExpanded(null)
    else openCluster(key)
  }

  // Close an open cluster popover on any outside click.
  useEffect(() => {
    if (!expanded) return
    const onDown = (e: MouseEvent) => {
      const t = e.target as Element
      if (!t.closest('.cluster') && !t.closest('.cluster-pop')) setExpanded(null)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [expanded])

  const pick = (id: string) => {
    setHover(null) // avoid a lingering hover label/tooltip after a tap on touch
    setExpanded(null)
    onPick(id)
  }

  const plotBottom = plot.top + plot.height
  const plotEnd = plot.left + plot.width
  const xTicks = cfg.xTicks.map((t) => ({ t, x: to.x(t) })).filter(({ x }) => x >= plot.left && x <= plot.right)
  const yTicks = cfg.yTicks.map((t) => ({ t, y: to.y(t) })).filter(({ y }) => y >= plot.top && y <= plotBottom)
  // A bloomed cluster needs no popover — its dots are tappable directly.
  const open = expanded ? clusters.find((c) => c.key === expanded && c.pts.length > 1 && !bloom.has(c.key)) : undefined

  return (
    <>
      <div class="zoom-ctrl">
        <button aria-label="Zoom in" onClick={() => zoom.zoomBy(1.5)}>
          +
        </button>
        <button aria-label="Zoom out" onClick={() => zoom.zoomBy(1 / 1.5)}>
          −
        </button>
        {view.k > 1.01 && (
          <button class="zoom-reset" aria-label="Reset zoom" onClick={zoom.reset}>
            ⟲
          </button>
        )}
      </div>

      <svg class="chart-svg" width={w} height={h} role="img" aria-label={`${cfg.xLabel} / ${cfg.yLabel}`}>
        <defs>
          <clipPath id="mc-clip">
            <rect x={plot.left} y={plot.top} width={plot.width} height={plot.height} />
          </clipPath>
        </defs>
        <g clip-path="url(#mc-clip)">
          {xTicks.map(({ t, x }) => (
            <line key={`gx${t}`} x1={x} y1={plot.top} x2={x} y2={plotBottom} class="grid" />
          ))}
          {yTicks.map(({ t, y }) => (
            <line key={`gy${t}`} x1={plot.left} y1={y} x2={plotEnd} y2={y} class="grid" />
          ))}
          {curves.map((c) => (
            <path key={c.label} d={c.d} stroke={c.color} stroke-width={1.5} fill="none" />
          ))}
          {[...bloom.values()].map((b) => (
            <circle key={`hub${b.cx},${b.cy}`} cx={b.cx} cy={b.cy} r={b.r + 7} fill="none" stroke="#8ecae62e" stroke-width={1} stroke-dasharray="2 3" />
          ))}
          {dots.map((d) => (
            <circle
              key={d.pt.id}
              cx={d.x}
              cy={d.y}
              r={4}
              fill={TYPE_COLORS[d.pt.type]}
              stroke="#00000066"
              stroke-width={1}
              opacity={highlight && !highlight.has(d.pt.id) ? 0.18 : 1}
            />
          ))}
        </g>
        {xTicks.map(({ t, x }) => (
          <text key={`tx${t}`} x={x} y={plotBottom + 16} class="tick" text-anchor="middle">
            {t}
          </text>
        ))}
        {yTicks.map(({ t, y }) => (
          <text key={`ty${t}`} x={plot.left - 8} y={y + 4} class="tick" text-anchor="end">
            {t}
          </text>
        ))}
        <text x={plot.left + plot.width / 2} y={h - 6} class="axis-title" text-anchor="middle">
          {cfg.xLabel}
        </text>
        <text class="axis-title" text-anchor="middle" transform={`translate(14 ${plot.top + plot.height / 2}) rotate(-90)`}>
          {cfg.yLabel}
        </text>
      </svg>

      {dots.map((d) => {
        const p = d.pt
        const isHover = hover === p.id
        const isHl = !!highlight && highlight.has(p.id)
        const labeled = isHover || isHl || labeledIds.has(p.id)
        const dim = !!highlight && !highlight.has(p.id)
        return (
          <button
            key={p.id}
            class={`chip${labeled ? ' labeled' : ''}${isHover ? ' active' : ''}${isHl ? ' hl' : ''}${dim ? ' dim' : ''}`}
            style={{
              left: `${d.x}px`,
              top: `${d.y}px`,
              background: labeled ? TYPE_COLORS[p.type] : 'transparent',
              color: labeled ? TYPE_TEXT[p.type] : undefined,
              zIndex: isHover ? 30 : isHl ? 20 : undefined,
            }}
            aria-label={p.label}
            onMouseEnter={() => enter(p.id)}
            onMouseLeave={() => leave(p.id)}
            onFocus={() => enter(p.id)}
            onBlur={() => leave(p.id)}
            onClick={() => !dragged.current && pick(p.id)}
          >
            {labeled && <span class="static-text">{p.label}</span>}
            {isHover && (
              <span class="tooltip">
                <strong>{p.label}</strong>
                {stat(p.lines)}
              </span>
            )}
          </button>
        )
      })}
      {glyphs.map((c) => {
        const hasHl = !!highlight && c.pts.some((p) => highlight.has(p.id))
        const dim = !!highlight && !hasHl
        return (
          <button
            key={c.key}
            class={`chip cluster${hasHl ? ' hl' : ''}${dim ? ' dim' : ''}`}
            style={{ left: `${c.cx}px`, top: `${c.cy}px`, zIndex: expanded === c.key ? 40 : hasHl ? 20 : undefined }}
            aria-label={`${c.pts.length} ${dict.search.move}`}
            aria-expanded={expanded === c.key}
            onPointerEnter={(e) => e.pointerType === 'mouse' && openCluster(c.key)}
            onPointerLeave={(e) => e.pointerType === 'mouse' && closeClusterSoon()}
            onFocus={() => openCluster(c.key)}
            onBlur={closeClusterSoon}
            onPointerDown={() => (openBeforePress.current = expanded === c.key)}
            onClick={(e) => clickCluster(c.key, e)}
          >
            <ClusterGlyph pts={c.pts} />
          </button>
        )
      })}
      {open && (
        <ClusterPopover key={open.key} cluster={open} onPick={pick} onEnter={() => clearTimeout(popTimer.current)} onLeave={closeClusterSoon} />
      )}
    </>
  )
}
