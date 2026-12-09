/** @jsxImportSource preact */
import { localName, type Dictionary, type Locale } from '@/lib/i18n'
import { statSummary, type MoveRef } from '@/lib/moveStats'
import { chartHref } from '@/lib/routes'
import { TYPE_COLORS } from '@/lib/types'
import { TypeIcon } from './TypeIcon'
import './MoveRow.css'

type Props = MoveRef & {
  locale: Locale
  dict: Dictionary
  recommended?: boolean // in pvpoke's recommended moveset → ★
  stats?: boolean // append the compact stat readout
  iconSize?: number
}

// One move of a Pokémon's moveset, linking to the move on its chart.
export function MoveRow(props: Props) {
  const { move, category, locale, dict, recommended, stats, iconSize = 15 } = props
  const summary = stats ? statSummary(props, dict) : null
  return (
    <a class="mv-row" href={chartHref(locale, move.id, category)} style={{ borderColor: TYPE_COLORS[move.type] }}>
      <span class="mv-type" style={{ background: TYPE_COLORS[move.type] }}>
        <TypeIcon type={move.type} size={iconSize} dict={dict} />
      </span>
      <span class="mv-name">{localName(locale, move)}</span>
      {recommended && (
        <span class="mv-rec" title={`${dict.pokemon.recommended} · pvpoke`}>
          ★
        </span>
      )}
      {summary && <span class="mv-stats">{summary}</span>}
    </a>
  )
}
