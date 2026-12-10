import { useCallback, useEffect, useState } from 'preact/hooks'
import { isLeague, type League } from '@/lib/leagues'
import { loadRankings, type Rankings } from '@/lib/rankings'
import { getStored, setStored } from '@/lib/storage'

const LEAGUE_KEY = 'pogo-league' // shared across pages so the choice sticks

// The chosen league (persisted) and its pvpoke rankings, fetched lazily per league.
// `ranks` is null while a league's file is loading — or, with `ranksError` set, after
// it failed to load (`retryRanks` fetches it again).
export function useLeague() {
  const [league, setLeague] = useState<League>('gl')
  const [ranks, setRanks] = useState<Rankings | null>(null)
  const [ranksError, setRanksError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const saved = getStored(LEAGUE_KEY)
    if (isLeague(saved)) setLeague(saved)
  }, [])

  useEffect(() => {
    let current = true // ignore a slower response for a league the user already left
    setRanks(null)
    setRanksError(false)
    loadRankings(league)
      .then((r) => current && setRanks(r))
      .catch(() => current && setRanksError(true))
    return () => {
      current = false
    }
  }, [league, attempt])

  const pickLeague = (l: League) => {
    setLeague(l)
    setStored(LEAGUE_KEY, l)
  }
  const retryRanks = useCallback(() => setAttempt((n) => n + 1), [])

  return { league, ranks, ranksError, retryRanks, pickLeague }
}
