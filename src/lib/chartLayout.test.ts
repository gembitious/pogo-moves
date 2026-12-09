import { describe, expect, it } from 'vitest'
import {
  IDENTITY,
  MAX_ZOOM,
  bloomClusters,
  clampView,
  clusterPoints,
  curvePath,
  layoutMarks,
  placeLabels,
  plotRect,
  projection,
  zoomAt,
} from './chartLayout'

// 474×258 container → a 400×200 plot at (56, 14).
const plot = plotRect({ w: 474, h: 258 })
const domain = { xMin: 0, xMax: 10, yMin: 0, yMax: 10 }
const pt = (id: string, x: number, y: number) => ({ id, x, y, label: id })

describe('plotRect', () => {
  it('insets the container by the axis gutters', () => {
    expect(plot).toMatchObject({ left: 56, top: 14, right: 456, bottom: 214, width: 400, height: 200 })
  })
  it('never goes negative for a container smaller than the gutters', () => {
    expect(plotRect({ w: 10, h: 10 })).toMatchObject({ width: 0, height: 0 })
  })
})

describe('projection', () => {
  it('maps the domain onto the plot with y pointing up', () => {
    const to = projection(domain, plot, IDENTITY)
    expect(to.x(0)).toBe(56)
    expect(to.x(10)).toBe(456)
    expect(to.y(0)).toBe(214)
    expect(to.y(10)).toBe(14)
  })
  it('scales about the plot origin and then pans', () => {
    const to = projection(domain, plot, { k: 2, tx: -100, ty: -50 })
    expect(to.x(5)).toBe(56 + 200 * 2 - 100)
    expect(to.y(10)).toBe(14 - 50)
  })
})

describe('clampView', () => {
  it('keeps the scale within [1, MAX_ZOOM]', () => {
    expect(clampView({ k: 0.2, tx: 0, ty: 0 }, plot).k).toBe(1)
    expect(clampView({ k: 99, tx: 0, ty: 0 }, plot).k).toBe(MAX_ZOOM)
  })
  it('limits the pan so the plot stays covered', () => {
    expect(clampView({ k: 2, tx: 50, ty: 50 }, plot)).toEqual({ k: 2, tx: 0, ty: 0 })
    expect(clampView({ k: 2, tx: -9999, ty: -9999 }, plot)).toEqual({ k: 2, tx: -400, ty: -200 })
  })
  it('returns the same object when nothing changes', () => {
    const v = { k: 2, tx: -10, ty: -10 }
    expect(clampView(v, plot)).toBe(v)
  })
})

describe('zoomAt', () => {
  it('keeps the data point under the focus fixed', () => {
    const before = projection(domain, plot, IDENTITY)
    const fx = before.x(3)
    const fy = before.y(7)
    const after = projection(domain, plot, zoomAt(IDENTITY, 2, fx, fy, plot))
    expect(after.x(3)).toBeCloseTo(fx, 9)
    expect(after.y(7)).toBeCloseTo(fy, 9)
  })
  it('zooming all the way back out returns to the identity view', () => {
    const zoomed = zoomAt(IDENTITY, 3, 300, 100, plot)
    expect(zoomAt(zoomed, 1 / 100, 120, 60, plot)).toEqual(IDENTITY)
  })
  it('applies the extra pan of a pinch', () => {
    const v = zoomAt({ k: 2, tx: -100, ty: -100 }, 1, 200, 100, plot, 30, -20)
    expect(v).toEqual({ k: 2, tx: -70, ty: -120 })
  })
})

describe('clusterPoints', () => {
  const to = projection(domain, plot, IDENTITY)
  it('merges points that land in the same screen cell and averages their position', () => {
    const clusters = clusterPoints([pt('a', 4.6, 5), pt('b', 4.9, 5), pt('far', 9, 9)], to, plot)
    expect(clusters).toHaveLength(2)
    const pair = clusters.find((c) => c.pts.length === 2)!
    expect(pair.pts.map((p) => p.id)).toEqual(['a', 'b'])
    expect(pair.cx).toBeCloseTo((to.x(4.6) + to.x(4.9)) / 2, 9)
  })
  it('culls points outside the plot', () => {
    expect(clusterPoints([pt('out', 11, 5), pt('in', 5, 5)], to, plot)).toHaveLength(1)
  })
  it('separates a merged pair once zoomed in', () => {
    const pair = [pt('a', 4.6, 5), pt('b', 4.9, 5)] // 12px apart at 1×
    const zoomed = projection(domain, plot, zoomAt(IDENTITY, 6, to.x(4.75), to.y(5), plot))
    expect(clusterPoints(pair, to, plot)).toHaveLength(1)
    expect(clusterPoints(pair, zoomed, plot)).toHaveLength(2)
  })
  it('yields nothing before the container has a size', () => {
    expect(clusterPoints([pt('a', 5, 5)], to, plotRect({ w: 0, h: 0 }))).toEqual([])
  })
})

describe('bloomClusters / layoutMarks', () => {
  const to = projection(domain, plot, IDENTITY)
  it('blooms a coincident pair that has room, into one dot per point', () => {
    const clusters = clusterPoints([pt('a', 5, 5), pt('b', 5, 5)], to, plot)
    const bloom = bloomClusters(clusters, plot)
    expect(bloom.size).toBe(1)
    const { dots, glyphs } = layoutMarks(clusters, bloom)
    expect(glyphs).toHaveLength(0)
    expect(dots.map((d) => d.pt.id)).toEqual(['a', 'b'])
    expect(Math.hypot(dots[0].x - dots[1].x, dots[0].y - dots[1].y)).toBeGreaterThan(8) // pulled apart
  })
  it('keeps a cluster collapsed when a neighbour crowds it', () => {
    const clusters = clusterPoints([pt('a', 5, 5), pt('b', 5, 5), pt('near', 5.8, 5)], to, plot)
    const bloom = bloomClusters(clusters, plot)
    const { dots, glyphs } = layoutMarks(clusters, bloom)
    expect(bloom.size).toBe(0)
    expect(glyphs).toHaveLength(1)
    expect(dots.map((d) => d.pt.id)).toEqual(['near'])
  })
  it('keeps a cluster collapsed at the plot edge', () => {
    const clusters = clusterPoints([pt('a', 0.1, 5), pt('b', 0.1, 5)], to, plot)
    expect(bloomClusters(clusters, plot).size).toBe(0)
  })
})

describe('placeLabels', () => {
  const to = projection(domain, plot, IDENTITY)
  it('labels lone points, and of two that would overlap only the higher one', () => {
    const clusters = clusterPoints([pt('low', 5, 5), pt('high', 5.7, 5.5), pt('alone', 1, 1)], to, plot)
    expect(clusters).toHaveLength(3)
    expect(placeLabels(clusters, 7)).toEqual(new Set(['high', 'alone']))
  })
  it('never labels clustered points', () => {
    const clusters = clusterPoints([pt('a', 5, 5), pt('b', 5, 5)], to, plot)
    expect(placeLabels(clusters, 7).size).toBe(0)
  })
})

describe('curvePath', () => {
  const to = projection(domain, plot, IDENTITY)
  it('draws one continuous segment for a curve inside the domain', () => {
    const d = curvePath((x) => x, domain, to, 10)
    expect(d.startsWith('M56.0 214.0 ')).toBe(true)
    expect(d.match(/M/g)).toHaveLength(1)
    expect(d.trim().endsWith('L456.0 14.0')).toBe(true)
  })
  it('lifts the pen where the curve leaves the y-domain or is undefined', () => {
    // 10/x is infinite at 0 and above the domain until x = 1
    const d = curvePath((x) => 10 / x, domain, to, 10)
    expect(d.startsWith('M96.0 14.0 ')).toBe(true)
    // out of range in the middle → two segments
    expect(curvePath((x) => (x > 3 && x < 7 ? 99 : 5), domain, to, 10).match(/M/g)).toHaveLength(2)
  })
})
