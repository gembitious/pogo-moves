/** @jsxImportSource preact */
import type { Dictionary } from '@/lib/i18n'
import './LoadError.css'

// "Failed to load" notice with a retry button (a data fetch failed).
export function LoadError({ dict, onRetry, class: className = 'dex-empty' }: { dict: Dictionary; onRetry: () => void; class?: string }) {
  return (
    <div class={className}>
      {dict.common.error}{' '}
      <button type="button" class="retry-btn btn" onClick={onRetry}>
        {dict.common.retry}
      </button>
    </div>
  )
}
