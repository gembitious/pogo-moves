/** @jsxImportSource preact */
import { LEAGUES, type League } from '@/lib/leagues'
import './LeagueBar.css'

// GL / UL / ML switch — a segment (styles/controls.css).
export function LeagueBar({ league, onPick, label }: { league: League; onPick: (l: League) => void; label: string }) {
  return (
    <div class="league-bar seg" role="group" aria-label={label}>
      {LEAGUES.map((l) => (
        <button key={l} type="button" class="league-btn" aria-pressed={league === l} onClick={() => onPick(l)}>
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  )
}
