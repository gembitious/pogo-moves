import { useEffect, useState } from 'preact/hooks'
import { isLeague, type League } from '@/lib/leagues'
import { loadRankings, type Rankings } from '@/lib/rankings'

const LEAGUE_KEY = 'pogo-league' // shared across pages so the choice sticks

// The chosen league (persisted) and its pvpoke rankings, fetched lazily per league.
// `ranks` is null while a league's file is loading.
export function useLeague() {
  const [league, setLeague] = useState<League>('gl')
  const [ranks, setRanks] = useState<Rankings | null>(null)

  useEffect(() => {
    const saved = localStorage.getItem(LEAGUE_KEY)
    if (isLeague(saved)) setLeague(saved)
  }, [])

  useEffect(() => {
    let current = true // ignore a slower response for a league the user already left
    setRanks(null)
    loadRankings(league)
      .then((r) => current && setRanks(r))
      .catch(() => {})
    return () => {
      current = false
    }
  }, [league])

  const pickLeague = (l: League) => {
    setLeague(l)
    localStorage.setItem(LEAGUE_KEY, l)
  }

  return { league, ranks, pickLeague }
}
