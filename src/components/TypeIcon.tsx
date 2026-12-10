/** @jsxImportSource preact */
import type { Dictionary } from '@/lib/i18n'
import { typeIconSrc } from '@/lib/routes'
import type { PokemonType } from '@/lib/types'

interface Props {
  type: PokemonType
  size: number
  dict: Dictionary
  title?: boolean // also show the type name as a hover tooltip
  class?: string
}

// A type's icon, labelled with its localized name.
export function TypeIcon({ type, size, dict, title, class: className }: Props) {
  return (
    <img
      class={className}
      src={typeIconSrc(type)}
      width={size}
      height={size}
      alt={dict.type[type]}
      title={title ? dict.type[type] : undefined}
    />
  )
}
