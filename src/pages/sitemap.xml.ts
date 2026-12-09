import type { APIRoute } from 'astro'
import { LOCALES } from '@/lib/i18n'
import { PAGES } from '@/lib/pages'

export const prerender = true

// Every locale × every page.
export const GET: APIRoute = ({ site }) => {
  const base = site ?? new URL('https://pogo-moves.vercel.app')
  const urls = LOCALES.flatMap((l) => PAGES.map((p) => new URL(`${l}${p.path}`, base).href))
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}
</urlset>
`
  return new Response(body, { headers: { 'Content-Type': 'application/xml' } })
}
