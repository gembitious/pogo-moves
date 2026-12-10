/** @jsxImportSource preact */
import { localName, type Locale } from '@/lib/i18n'
import type { PokemonEntry } from '@/lib/pokemonIndex'
import { pokemonHref } from '@/lib/routes'
import { PokeSprite } from './PokeSprite'
import './PokeCard.css'

// Sprite + name tile linking to the species' page (optionally with a league score).
export function PokeCard({ mon, locale, score }: { mon: PokemonEntry; locale: Locale; score?: number }) {
  const name = localName(locale, mon)
  return (
    <a class="poke-card" href={pokemonHref(locale, mon.id)} title={name}>
      <PokeSprite mon={mon} />
      <span class="poke-name static-text">{name}</span>
      {score != null && <span class="poke-card-score">{score}</span>}
    </a>
  )
}
