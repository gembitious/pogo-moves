import { test as base, expect } from '@playwright/test'

// Hermetic pages: only the site under test is reachable, so the web-font CDNs can't
// slow a run down or make it depend on the network.
//
// `page.goto` also waits for the islands to hydrate (Astro drops the `ssr` attribute
// once an island is interactive) — typing into a server-rendered input before that
// is silently lost.
export const test = base.extend({
  page: async ({ page, baseURL }, use) => {
    await page.route('**/*', (route) => (route.request().url().startsWith(baseURL!) ? route.continue() : route.abort()))
    const goto = page.goto.bind(page)
    page.goto = async (url, options) => {
      const response = await goto(url, options)
      await expect(page.locator('astro-island[ssr]')).toHaveCount(0)
      return response
    }
    await use(page)
  },
})

export const param = (url: string, key: string) => new URL(url).searchParams.get(key)

export { expect }
