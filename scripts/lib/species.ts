// The layer build-pokemon-index puts on top of the pvpoke roster: a species' Korean
// name and its sprite, both derived from local files only (scripts/data name tables,
// public/images/pokemon). Being offline and deterministic, the same derivation lets
// check-data tell when the committed index no longer matches those files.
import { readdirSync } from 'node:fs'
import { SPRITES_DIR, abs, readJson, readText } from './files.ts'

export interface SpeciesLayer {
  /** Display name: Korean base name (English if we have none) + the form label. */
  name(dex: number, speciesName: string): string
  /** Sprite path under public/, or null when we have no image for the species. */
  sprite(dex: number, speciesName: string): string | null
  /** Whether the name tables have a Korean base name for this dex. */
  hasKoName(dex: number): boolean
}

// form label (speciesName parenthetical) -> Korean
const FORM_KO: Record<string, string> = {
  shadow: '섀도', mega: '메가', 'mega x': '메가 X', 'mega y': '메가 Y', primal: '원시',
  alolan: '알로라', galarian: '가라르', hisuian: '히스이', paldean: '팔데아',
  therian: '영물', origin: '오리진', incarnate: '화신', attack: '어택', defense: '디펜스', speed: '스피드',
}
// form label -> sprite filename suffix (where it differs)
const SPRITE_FORM: Record<string, string> = { alolan: 'alola', galarian: 'galarian', hisuian: 'hisuian', paldean: 'paldea' }

const formOf = (name: string) => name.match(/\(([^)]+)\)$/)?.[1] ?? null // "Raichu (Alolan)" -> "Alolan"
const baseName = (name: string) => name.replace(/ \([^)]+\)$/, '')

export function loadSpeciesLayer(): SpeciesLayer {
  // Korean species names by national dex (PokeAPI species-i18n + manual overrides).
  const ko = new Map<string, string>()
  for (const line of readText('scripts/data/species-i18n.csv').split('\n').slice(1)) {
    const c = line.split(',')
    if (c[1] === '3') ko.set(c[0], c[2])
  }
  const koExtra = readJson<Record<string, string>>('scripts/data/species-ko-extra.json')
  const koBase = (dex: number): string | undefined => koExtra[dex] ?? ko.get(String(dex))
  const sprites = new Set(readdirSync(abs(SPRITES_DIR)).map((f) => f.replace(/\.png$/, '')))

  return {
    name(dex, speciesName) {
      const base = koBase(dex) ?? baseName(speciesName)
      const form = formOf(speciesName)
      return form ? `${base} (${FORM_KO[form.toLowerCase()] ?? form})` : base
    },
    sprite(dex, speciesName) {
      const form = formOf(speciesName)
      if (form) {
        const sf = SPRITE_FORM[form.toLowerCase()] ?? form.toLowerCase().replace(/[^a-z0-9]+/g, '_')
        if (sprites.has(`${dex}_${sf}`)) return `images/pokemon/${dex}_${sf}.png`
      }
      return sprites.has(String(dex)) ? `images/pokemon/${dex}.png` : null
    },
    hasKoName: (dex) => koBase(dex) !== undefined,
  }
}
