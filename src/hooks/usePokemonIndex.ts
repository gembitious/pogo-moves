import { useCallback, useState } from 'preact/hooks'
import { loadPokemonIndex, type PokemonIndex } from '@/lib/pokemonIndex'

// The lazily-fetched Pokémon index as component state. Nothing is fetched until
// `load` is called — eagerly on mount by the pages built around the roster, or on
// first search focus / panel open by the chart pages.
export function usePokemonIndex() {
  const [index, setIndex] = useState<PokemonIndex | null>(null)
  const [error, setError] = useState(false)

  const load = useCallback(async () => {
    setError(false)
    try {
      const d = await loadPokemonIndex()
      setIndex(d)
      return d
    } catch (e) {
      setError(true)
      throw e
    }
  }, [])
  // Fire-and-forget variant for event handlers (focus, retry): a failure is surfaced
  // via `error` instead of an unhandled rejection.
  const request = useCallback(() => {
    load().catch(() => {})
  }, [load])

  return { index, error, load, request }
}
