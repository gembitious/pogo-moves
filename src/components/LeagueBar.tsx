/** @jsxImportSource preact */
import { LEAGUES, type League } from '@/lib/leagues'
import './LeagueBar.css'

// GL / UL / ML switch.
export function LeagueBar({ league, onPick }: { league: League; onPick: (l: League) => void }) {
  return (
    <div class="league-bar">
      {LEAGUES.map((l) => (
        <button key={l} class={`league-btn${league === l ? ' active' : ''}`} aria-pressed={league === l} onClick={() => onPick(l)}>
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  )
}
