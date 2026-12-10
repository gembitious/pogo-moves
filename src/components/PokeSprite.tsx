/** @jsxImportSource preact */
import { useState } from 'preact/hooks'
import { TYPE_COLORS, TYPE_TEXT } from '@/lib/types'
import type { PokemonEntry } from '@/lib/pokemonIndex'
import { asset } from '@/lib/routes'
import './PokeSprite.css'

// Pokémon sprite with a type-colored {dex} placeholder when the image is
// missing or fails to load.
export function PokeSprite({ mon, size = 56 }: { mon: PokemonEntry; size?: number }) {
  const [err, setErr] = useState(false)
  if (!mon.sprite || err) {
    return (
      <span
        class="poke-ph"
        style={{ width: size, height: size, fontSize: Math.max(12, Math.round(size * 0.22)), background: TYPE_COLORS[mon.types[0]], color: TYPE_TEXT[mon.types[0]] }}
      >
        {mon.dex}
      </span>
    )
  }
  return (
    <img
      class="poke-img"
      style={{ width: size, height: size }}
      src={asset(mon.sprite)}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      onError={() => setErr(true)}
    />
  )
}
