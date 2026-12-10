import { defineConfig, devices } from '@playwright/test'

// Smoke tests for the built site (the islands' URL-state flows). They run against
// `astro preview`, so build first: `npm run build && npm run e2e`.
// A port of its own: on Astro's default (4321) a running `astro dev` would be reused
// and the suite would silently test the dev server instead of the build.
// E2E_PORT overrides it, so several checkouts (worktrees) can run the suite at once.
const PORT = Number(process.env.E2E_PORT) || 4387

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    serviceWorkers: 'block', // a cached shell would hide what the build under test serves
    trace: 'off',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'touch', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `npm run preview -- --port ${PORT}`,
    url: `http://localhost:${PORT}/ko/`,
    reuseExistingServer: !process.env.CI,
  },
})
