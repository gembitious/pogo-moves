// Scatter-chart geometry — pure functions from (data, chart size, zoom) to pixels:
// the zoom/pan transform, screen-space clustering of overlapping points, the "bloom"
// that scatters a cluster once zooming opens room for it, label placement and the
// iso-curve paths. No DOM, no state; the chart component just draws the result.
import type { ChartConfig } from './chartConfig'

export interface Size {
  w: number
  h: number
}

// Zoom scale (k ≥ 1) + pan offset in screen px, applied about the plot's origin.
export interface View {
  k: number
  tx: number
  ty: number
}
export const IDENTITY: View = { k: 1, tx: 0, ty: 0 }
export const MAX_ZOOM = 6

const PAD = { left: 56, right: 18, top: 14, bottom: 44 } // px around the plot area
const CELL = 26 // px grid for collapsing overlapping points into one cluster

// The plot area (inside the axis gutters) of a chart container, in px.
export interface Plot {
  left: number
  top: number
  right: number
  bottom: number
  width: number
  height: number
}

export function plotRect({ w, h }: Size): Plot {
  const width = Math.max(0, w - PAD.left - PAD.right)
  const height = Math.max(0, h - PAD.top - PAD.bottom)
  return { left: PAD.left, top: PAD.top, right: w - PAD.right, bottom: h - PAD.bottom, width, height }
}

const clampK = (k: number) => Math.max(1, Math.min(MAX_ZOOM, k))

// Keep the scale in range and the pan such that the plot stays fully covered.
// Returns the same object when nothing needed clamping (lets setState bail out).
export function clampView(v: View, plot: Plot): View {
  const k = clampK(v.k)
  const tx = Math.min(0, Math.max(plot.width * (1 - k), v.tx))
  const ty = Math.min(0, Math.max(plot.height * (1 - k), v.ty))
  return k === v.k && tx === v.tx && ty === v.ty ? v : { k, tx, ty }
}

// Multiply the scale by `factor`, keeping the point under (fx, fy) fixed, then pan
// by (dx, dy) — a wheel / button step, or one frame of a two-finger pinch.
export function zoomAt(v: View, factor: number, fx: number, fy: number, plot: Plot, dx = 0, dy = 0): View {
  const k = clampK(v.k * factor)
  const r = k / v.k
  return clampView({ k, tx: (fx - plot.left) * (1 - r) + v.tx * r + dx, ty: (fy - plot.top) * (1 - r) + v.ty * r + dy }, plot)
}

type Domain = Pick<ChartConfig, 'xMin' | 'xMax' | 'yMin' | 'yMax'>
export interface Projection {
  x: (v: number) => number
  y: (v: number) => number
}

// Data → screen px: the base projection onto the plot, then the zoom/pan on top.
export function projection(d: Domain, plot: Plot, view: View): Projection {
  const baseX = (v: number) => plot.left + ((v - d.xMin) / (d.xMax - d.xMin)) * plot.width
  const baseY = (v: number) => plot.top + (1 - (v - d.yMin) / (d.yMax - d.yMin)) * plot.height
  return {
    x: (v) => plot.left + (baseX(v) - plot.left) * view.k + view.tx,
    y: (v) => plot.top + (baseY(v) - plot.top) * view.k + view.ty,
  }
}

export const inPlot = (x: number, y: number, plot: Plot) => x >= plot.left && x <= plot.right && y >= plot.top && y <= plot.bottom

export interface Cluster<P> {
  key: string
  cx: number // centroid, screen px
  cy: number
  pts: P[]
}

// Bin points into screen-space cells, so a dense region collapses into one cluster
// instead of a pile of overlapping dots. Points panned/zoomed outside the plot are
// culled (rather than piling up on its edge).
export function clusterPoints<P extends { x: number; y: number }>(points: P[], to: Projection, plot: Plot): Cluster<P>[] {
  if (plot.width <= 0 || plot.height <= 0) return []
  const cells = new Map<string, { sx: number; sy: number; pts: P[] }>()
  for (const p of points) {
    const cx = to.x(p.x)
    const cy = to.y(p.y)
    if (!inPlot(cx, cy, plot)) continue
    const key = `${Math.floor(cx / CELL)}|${Math.floor(cy / CELL)}`
    const cell = cells.get(key)
    if (cell) {
      cell.sx += cx
      cell.sy += cy
      cell.pts.push(p)
    } else cells.set(key, { sx: cx, sy: cy, pts: [p] })
  }
  return [...cells.entries()].map(([key, c]) => ({ key, cx: c.sx / c.pts.length, cy: c.sy / c.pts.length, pts: c.pts }))
}

export interface Bloom {
  pos: { x: number; y: number }[] // one per cluster point, in order
  r: number // radius the dots occupy
  cx: number
  cy: number
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))

// Bloom: when a multi-point cluster has enough free space around it (opened up by
// zooming in), scatter its points in a sunflower pattern into that space so each
// becomes an individual, tappable dot. This is the only way to pull apart exactly
// coincident points (same DPT/EPT) — zoom alone can never separate them.
// Returns the clusters that bloom, by cluster key.
export function bloomClusters<P>(clusters: Cluster<P>[], plot: Plot): Map<string, Bloom> {
  const out = new Map<string, Bloom>()
  for (const c of clusters) {
    const n = c.pts.length
    if (n < 2) continue
    let nearest = Infinity
    for (const o of clusters) {
      if (o !== c) nearest = Math.min(nearest, Math.hypot(o.cx - c.cx, o.cy - c.cy))
    }
    const need = 0.62 * 15 * Math.sqrt(n) // radius to seat n dots ~15px apart
    const avail = Math.min(nearest / 2 - 6, c.cx - plot.left, plot.right - c.cx, c.cy - plot.top, plot.bottom - c.cy, 96)
    if (avail < 16 || avail < need) continue // not enough room — stay a glyph
    const pos = c.pts.map((_, i) => {
      const rr = need * Math.sqrt(i / (n - 1))
      const a = i * GOLDEN_ANGLE
      return { x: c.cx + rr * Math.cos(a), y: c.cy + rr * Math.sin(a) }
    })
    out.set(c.key, { pos, r: need, cx: c.cx, cy: c.cy })
  }
  return out
}

export interface Marks<P> {
  dots: { pt: P; x: number; y: number }[] // individually placed points
  glyphs: Cluster<P>[] // clusters that stay collapsed (no room to bloom)
}

// Flatten clusters into individual dots (singletons + bloomed members) and the
// glyphs that stay collapsed.
export function layoutMarks<P>(clusters: Cluster<P>[], bloom: Map<string, Bloom>): Marks<P> {
  const dots: Marks<P>['dots'] = []
  const glyphs: Cluster<P>[] = []
  for (const c of clusters) {
    const b = bloom.get(c.key)
    if (c.pts.length === 1) dots.push({ pt: c.pts[0], x: c.cx, y: c.cy })
    else if (b) c.pts.forEach((pt, i) => dots.push({ pt, x: b.pos[i].x, y: b.pos[i].y }))
    else glyphs.push(c)
  }
  return { dots, glyphs }
}

// Label as many lone points as fit without overlapping, higher-`y` (more valuable)
// points claiming contested space first. `charW` is the average glyph width in px.
// Returns the ids that get a label.
export function placeLabels<P extends { id: string; y: number; label: string }>(clusters: Cluster<P>[], charW: number): Set<string> {
  const ids = new Set<string>()
  const placed: { l: number; r: number; t: number; b: number }[] = []
  const singles = clusters.filter((c) => c.pts.length === 1).sort((a, b) => b.pts[0].y - a.pts[0].y)
  for (const c of singles) {
    const p = c.pts[0]
    const hw = (Math.min(p.label.length, 8) * charW + 12) / 2
    const box = { l: c.cx - hw, r: c.cx + hw, t: c.cy - 9, b: c.cy + 9 }
    if (!placed.some((q) => box.l < q.r && box.r > q.l && box.t < q.b && box.b > q.t)) {
      placed.push(box)
      ids.add(p.id)
    }
  }
  return ids
}

// SVG path for y = fn(x) across the x-domain, lifting the pen wherever the curve
// leaves the y-domain (or is undefined).
export function curvePath(fn: (x: number) => number, d: Domain, to: Projection, steps = 160): string {
  let path = ''
  let pen = false
  for (let i = 0; i <= steps; i++) {
    const x = d.xMin + (i / steps) * (d.xMax - d.xMin)
    const y = fn(x)
    if (!isFinite(y) || y < d.yMin || y > d.yMax) {
      pen = false
      continue
    }
    path += `${pen ? 'L' : 'M'}${to.x(x).toFixed(1)} ${to.y(y).toFixed(1)} `
    pen = true
  }
  return path
}
