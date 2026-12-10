import { useEffect, useState } from 'preact/hooks'

// Whether a CSS media query matches, kept live. False on the server and on the
// first client render (so hydration matches), then the real value.
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const sync = () => setMatches(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [query])
  return matches
}
