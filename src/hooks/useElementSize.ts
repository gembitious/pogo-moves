import { useEffect, useState } from 'preact/hooks'
import type { RefObject } from 'preact'
import type { Size } from '@/lib/chartLayout'

// Track an element's content-box size (rounded px); {0, 0} until first measured.
export function useElementSize(ref: RefObject<HTMLElement>): Size {
  const [size, setSize] = useState<Size>({ w: 0, h: 0 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect
      setSize({ w: Math.round(r.width), h: Math.round(r.height) })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return size
}
