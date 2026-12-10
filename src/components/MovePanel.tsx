/** @jsxImportSource preact */
import { useEffect, useRef, useState } from 'preact/hooks'
import type { PokemonType } from '@/lib/types'
import { fmt, type Dictionary, type Locale } from '@/lib/i18n'
import type { PokemonEntry } from '@/lib/pokemonIndex'
import { LoadError } from './LoadError'
import { PokeCard } from './PokeCard'
import { TypeIcon } from './TypeIcon'
import './MovePanel.css'

interface Props {
  point: { type: PokemonType; label: string; lines: string[] }
  mons: PokemonEntry[] | null
  loading: boolean
  loadErr: boolean
  shadowLocked: boolean
  locale: Locale
  dict: Dictionary
  detailHref?: string
  onRetry: () => void
  onClose: () => void
  onShowMons?: () => void // fired when the user reveals the Pokémon list (lazy-loads the index)
}

// Move → "who uses it" panel. Owns its focus management (focus on open, restore on
// close, Escape, Tab trap) for the lifetime it's mounted.
export function MovePanel({ point, mons, loading, loadErr, shadowLocked, locale, dict, detailHref, onRetry, onClose, onShowMons }: Props) {
  const panelRef = useRef<HTMLDivElement>(null)
  // Two-step depth for touch devices: show the move's stats first, then reveal the
  // Pokémon list (and lazy-load the index) on request. Hover-capable devices (desktop)
  // already preview stats via the chart tooltip, so the panel opens straight to the list.
  const hoverable = () => typeof window === 'undefined' || window.matchMedia('(hover: hover)').matches
  const [showMons, setShowMons] = useState(hoverable)
  useEffect(() => setShowMons(hoverable()), [point.label])
  useEffect(() => {
    if (showMons) onShowMons?.()
  }, [showMons, point.label])
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    const t = setTimeout(() => panelRef.current?.querySelector<HTMLElement>('.panel-close')?.focus(), 0)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(t)
      window.removeEventListener('keydown', onKey)
      prev?.focus?.()
    }
  }, [])

  return (
    <div class="panel-backdrop" onClick={onClose}>
      <div
        class="move-panel"
        role="dialog"
        aria-modal="true"
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key !== 'Tab') return
          const els = panelRef.current?.querySelectorAll<HTMLElement>('a[href], button')
          if (!els || !els.length) return
          const first = els[0]
          const last = els[els.length - 1]
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault()
            last.focus()
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault()
            first.focus()
          }
        }}
      >
        <button type="button" class="panel-close" onClick={onClose} aria-label={dict.panel.close}>
          ×
        </button>
        <div class="panel-head">
          <TypeIcon class="panel-type" type={point.type} size={20} dict={dict} />
          <strong>{point.label}</strong>
        </div>
        <div class="panel-stats">
          {point.lines.map((line, i) => (
            <span key={i}>{line}</span>
          ))}
        </div>
        {detailHref && (
          <a class="btn btn-link panel-details" href={detailHref}>
            {dict.panel.details} →
          </a>
        )}
        {!showMons ? (
          <button type="button" class="btn panel-show-mons" onClick={() => setShowMons(true)} aria-expanded={false}>
            <span>
              {dict.panel.showUsedBy}
              {mons && <span class="panel-show-count">{fmt(dict.panel.count, { n: mons.length })}</span>}
            </span>
            <span class="panel-show-chevron" aria-hidden="true">
              ›
            </span>
          </button>
        ) : (
          <>
            <div class="panel-sub">
              <span>{dict.panel.usedBy}</span>
              {mons && <span class="panel-count">{fmt(dict.panel.count, { n: mons.length })}</span>}
            </div>
            {loadErr ? (
              <LoadError class="panel-msg" dict={dict} onRetry={onRetry} />
            ) : loading ? (
              <div class="panel-msg">{dict.panel.loading}</div>
            ) : mons && mons.length === 0 ? (
              <div class="panel-msg">{shadowLocked ? dict.panel.shadowOnly : dict.panel.none}</div>
            ) : (
              <div class="poke-grid scroll-hidden">
                {mons!.map((m) => (
                  <PokeCard key={m.id} mon={m} locale={locale} />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
