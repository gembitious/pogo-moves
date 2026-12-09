/** @jsxImportSource preact */
import type { Dictionary } from '@/lib/i18n'
import { TYPE_COLORS, TYPE_TEXT, type PokemonType } from '@/lib/types'
import { TypeIcon } from './TypeIcon'
import './TypeBadge.css'

// Type-colored pill: icon + localized type name.
export function TypeBadge({ type, dict, iconSize = 16 }: { type: PokemonType; dict: Dictionary; iconSize?: number }) {
  return (
    <span class="dex-type" style={{ background: TYPE_COLORS[type], color: TYPE_TEXT[type] }}>
      <TypeIcon type={type} size={iconSize} dict={dict} />
      {dict.type[type]}
    </span>
  )
}
