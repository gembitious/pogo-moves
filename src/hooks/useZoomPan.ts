import { useEffect, useRef, useState } from 'preact/hooks'
import type { RefObject } from 'preact'
import { IDENTITY, clampView, zoomAt, type Plot, type View } from '@/lib/chartLayout'

export interface ZoomPan {
  view: View
  /** Zoom by `factor` about a point (container px); defaults to the plot centre. */
  zoomBy: (factor: number, fx?: number, fy?: number) => void
  reset: () => void
  /** True while (and just after) a drag/pinch — lets click handlers ignore the release. */
  dragged: RefObject<boolean>
  /** Spread onto the container element. */
  handlers: {
    onPointerDown: (e: PointerEvent) => void
    onPointerMove: (e: PointerEvent) => void
    onPointerUp: (e: PointerEvent) => void
    onPointerCancel: (e: PointerEvent) => void
    onPointerLeave: (e: PointerEvent) => void
  }
}

const WHEEL_STEP = 1.18
const DRAG_SLOP = 3 // px of movement before a press counts as a drag

// Zoom + pan state for a chart container: drag to pan, two-finger pinch or wheel to
// zoom. `enabled` gates the gestures (e.g. off while the container shows a list).
export function useZoomPan(ref: RefObject<HTMLElement>, plot: Plot, enabled: boolean): ZoomPan {
  const [view, setView] = useState<View>(IDENTITY)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<{ x: number; y: number; dist: number } | null>(null)
  const dragged = useRef(false)

  // Re-clamp the pan when the chart is resized.
  useEffect(() => {
    setView((v) => clampView(v, plot))
  }, [plot.width, plot.height])

  const zoomBy = (factor: number, fx = plot.left + plot.width / 2, fy = plot.top + plot.height / 2) =>
    setView((v) => zoomAt(v, factor, fx, fy, plot))
  const reset = () => setView(IDENTITY)

  const local = (e: { clientX: number; clientY: number }) => {
    const r = ref.current?.getBoundingClientRect()
    return r ? { x: e.clientX - r.left, y: e.clientY - r.top } : { x: 0, y: 0 }
  }
  // Midpoint + spread of the first two active pointers.
  const pinch = (pts: { x: number; y: number }[]) => ({
    x: (pts[0].x + pts[1].x) / 2,
    y: (pts[0].y + pts[1].y) / 2,
    dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
  })

  const onPointerDown = (e: PointerEvent) => {
    if (!enabled) return
    const p = local(e)
    pointers.current.set(e.pointerId, p)
    dragged.current = false
    const pts = [...pointers.current.values()]
    gesture.current = pts.length >= 2 ? pinch(pts) : { x: p.x, y: p.y, dist: 0 }
  }
  const onPointerMove = (e: PointerEvent) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return
    pointers.current.set(e.pointerId, local(e))
    const g = gesture.current
    const pts = [...pointers.current.values()]
    if (pts.length >= 2) {
      const now = pinch(pts)
      if (g.dist > 0) setView((v) => zoomAt(v, now.dist / g.dist, now.x, now.y, plot, now.x - g.x, now.y - g.y))
      gesture.current = now
      dragged.current = true
    } else {
      const p = pts[0]
      const dx = p.x - g.x
      const dy = p.y - g.y
      if (Math.abs(dx) + Math.abs(dy) > DRAG_SLOP) dragged.current = true
      setView((v) => clampView({ k: v.k, tx: v.tx + dx, ty: v.ty + dy }, plot))
      gesture.current = { x: p.x, y: p.y, dist: 0 }
    }
  }
  const onPointerUp = (e: PointerEvent) => {
    pointers.current.delete(e.pointerId)
    const pts = [...pointers.current.values()]
    gesture.current = pts.length === 1 ? { x: pts[0].x, y: pts[0].y, dist: 0 } : null
    // Clear after the click that follows this release has been dispatched.
    if (pts.length === 0) setTimeout(() => (dragged.current = false), 0)
  }

  // Wheel zoom (non-passive so we can prevent page scroll).
  useEffect(() => {
    const el = ref.current
    if (!el || !enabled) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const p = local(e)
      zoomBy(e.deltaY < 0 ? WHEEL_STEP : 1 / WHEEL_STEP, p.x, p.y)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [enabled, plot.width, plot.height])

  return {
    view,
    zoomBy,
    reset,
    dragged,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onPointerLeave: onPointerUp },
  }
}
