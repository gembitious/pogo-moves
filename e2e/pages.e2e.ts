import type { Page } from '@playwright/test'
import { expect, param, test } from './fixtures'

test.describe('pokemon page', () => {
  test('?p= restores the species card with stats, moves and move counts', async ({ page }) => {
    await page.goto('/ko/pokemon?p=swampert')
    await expect(page.locator('.dex-name')).toContainText('대짱이')
    await expect(page.locator('.dex-stat')).toHaveCount(3)
    expect(await page.locator('.dex-moves .mv-row').count()).toBeGreaterThan(3)
    await expect(page.locator('table.mc')).toBeVisible()
  })

  test('searching selects a species and writes ?p=', async ({ page }) => {
    await page.goto('/ko/pokemon')
    await page.locator('.poke-input').fill('이상해씨')
    await page.getByRole('option', { name: /이상해씨/ }).first().click()
    await expect(page.locator('.dex-name')).toContainText('이상해씨')
    expect(param(page.url(), 'p')).toBe('bulbasaur')
  })

  test('IV checker ranks spreads and follows the league', async ({ page }) => {
    await page.goto('/ko/pokemon?p=swampert')
    const toggle = page.getByRole('button', { name: /IV 랭크/ })
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await expect(page.locator('.iv-table tbody tr').first()).toBeVisible()
    expect(await page.locator('.iv-table tbody tr').count()).toBeGreaterThanOrEqual(10)
    const gl = await page.locator('.iv-yours').innerText()
    await page.getByRole('button', { name: 'ML', exact: true }).click()
    await expect(page.getByRole('button', { name: 'ML', exact: true })).toHaveAttribute('aria-pressed', 'true')
    // 15/15/15 is rank 1 only where the CP cap doesn't bind.
    await expect(page.locator('.iv-yours')).toContainText('#1 ')
    expect(await page.locator('.iv-yours').innerText()).not.toBe(gl)
  })

  test('?c= restores the compare view; closing returns to the single card', async ({ page }) => {
    await page.goto('/ko/pokemon?p=swampert&c=venusaur')
    const cmp = page.locator('.dex-card.cmp')
    await expect(cmp).toBeVisible()
    await expect(cmp.locator('.cmp-name')).toHaveText([/대짱이/, /이상해꽃/])
    await expect(cmp.locator('.cmp-bp-row')).toHaveCount(2)
    await cmp.locator('.cmp-topbar .dex-clear').click()
    await expect(cmp).toBeHidden()
    await expect(page.locator('.dex-name')).toContainText('대짱이')
    expect(param(page.url(), 'c')).toBeNull()
    expect(param(page.url(), 'p')).toBe('swampert')
  })

  // Two columns (summary | moves) on a wide screen, one column on a phone; the
  // compare view uses the same frame.
  for (const [what, url, left, right] of [
    ['species card', '/ko/pokemon?p=swampert', '.dex-sum', '.dex-main'],
    ['compare view', '/ko/pokemon?p=swampert&c=venusaur', '.cmp-sum', '.cmp-main'],
  ] as const) {
    test(`the ${what}: side by side on desktop, stacked on touch`, async ({ page, isMobile }) => {
      await page.goto(url)
      const a = (await page.locator(left).boundingBox())!
      const b = (await page.locator(right).boundingBox())!
      if (isMobile) {
        expect(Math.abs(b.x - a.x)).toBeLessThan(1) // same column
        expect(b.y).toBeGreaterThanOrEqual(a.y + a.height - 1) // below, no overlap
      } else {
        expect(b.x).not.toBe(a.x)
        expect(b.x).toBeGreaterThanOrEqual(a.x + a.width - 1) // beside, no overlap
        expect(Math.abs(b.y - a.y)).toBeLessThan(1) // tops level
      }
      expect(await page.locator('.main').evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0)
    })
  }

  test('evolution precedes the IV rank beside the moves; one column keeps the old order', async ({ page, isMobile }) => {
    await page.goto('/ko/pokemon?p=swampert')
    const parts = page.locator('.dex-sum > .dex-evo, .dex-sum > .dex-iv')
    await expect(parts).toHaveCount(2)
    await expect
      .poll(() => parts.evaluateAll((els) => els.map((e) => e.className)))
      .toEqual(isMobile ? ['dex-iv', 'dex-evo'] : ['dex-evo', 'dex-iv'])
  })

  test('the last control clears the bottom of .main', async ({ page }) => {
    await page.goto('/ko/pokemon?p=swampert')
    const toggles = page.locator('.dex-toggle')
    await expect(toggles.first()).toBeVisible()
    const main = page.locator('.main')
    await main.evaluate((e) => e.scrollTo(0, e.scrollHeight))
    const last = (await toggles.last().boundingBox())!
    const box = (await main.boundingBox())!
    expect(last.y + last.height).toBeLessThanOrEqual(box.y + box.height - 8)
  })

  test('a move row deep-links to its chart panel', async ({ page }) => {
    await page.goto('/ko/pokemon?p=swampert')
    await expect(page.locator('.dex-moves .mv-row[href="/ko/fast?m=mud_shot"]')).toBeVisible()
    await expect(page.locator('.dex-moves .mv-row[href="/ko?m=earthquake"]')).toBeVisible()
  })
})

test.describe('move page', () => {
  test('?m= restores the move detail with its users and league picks', async ({ page }) => {
    await page.goto('/ko/move?m=counter')
    await expect(page.locator('.mv-detail h2')).toHaveText('카운터')
    await expect(page.locator('.mv-detail-stats span').first()).toContainText('위력')
    const sections = page.locator('.mv-sec')
    await expect(sections.nth(0).locator('.poke-card').first()).toBeVisible()
    await expect(sections.nth(0).locator('.poke-card').first()).toHaveAttribute('href', /\/ko\/pokemon\?p=/)
    await expect(sections.nth(1).locator('.league-btn')).toHaveCount(3)
    await expect(page.getByRole('group', { name: '리그' })).toBeVisible()
  })

  test('searching selects a move and writes ?m=', async ({ page }) => {
    await page.goto('/en/move')
    await page.locator('.poke-input').fill('Acid Spray')
    await page.getByRole('option', { name: /Acid Spray/ }).click()
    await expect(page.locator('.mv-detail h2')).toHaveText('Acid Spray')
    expect(param(page.url(), 'm')).toBe('acid_spray')
  })

  test('a failed rankings load shows a retry that recovers', async ({ page }) => {
    let fail = true
    await page.route('**/data/rankings-gl.json', (route) => (fail ? route.abort() : route.continue()))
    await page.goto('/ko/move?m=counter')
    const picks = page.locator('.mv-sec').nth(1)
    await expect(picks.locator('.retry-btn')).toBeVisible()
    fail = false
    await picks.locator('.retry-btn').click()
    await expect(picks.locator('.poke-card').first()).toBeVisible()
    await expect(picks.locator('.retry-btn')).toHaveCount(0)
  })
})

test.describe('blocked storage', () => {
  // Browsers that block site data throw on every localStorage access.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const blocked = () => {
        throw new DOMException('storage is blocked', 'SecurityError')
      }
      Storage.prototype.getItem = blocked
      Storage.prototype.setItem = blocked
      Storage.prototype.removeItem = blocked
    })
  })

  test('a selection still reaches the URL', async ({ page }) => {
    await page.goto('/ko/pokemon')
    await page.locator('.poke-input').fill('이상해씨')
    await page.getByRole('option', { name: /이상해씨/ }).first().click()
    await expect(page.locator('.dex-name')).toContainText('이상해씨')
    expect(param(page.url(), 'p')).toBe('bulbasaur')
  })

  test('the league can still be switched', async ({ page }) => {
    await page.goto('/ko/move?m=counter')
    await page.getByRole('button', { name: 'UL', exact: true }).click()
    await expect(page.getByRole('button', { name: 'UL', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.mv-sec').nth(1).locator('.poke-card').first()).toBeVisible()
  })
})

test.describe('team page', () => {
  test('?t= restores the team; removing a member updates the param', async ({ page }) => {
    await page.goto('/ko/team?t=swampert,venusaur,skarmory')
    await expect(page.locator('.team-chip')).toHaveCount(3)
    await expect(page.locator('table.cov tbody tr')).toHaveCount(18)
    // water/ground + grass/poison + steel/flying STAB misses these six
    await expect(page.locator('.team-miss .dex-type')).toHaveText(['노말', '비행', '에스퍼', '고스트', '드래곤', '악'])
    await page.locator('.team-chip-x').first().click()
    await expect(page.locator('.team-chip')).toHaveCount(2)
    expect(param(page.url(), 't')).toBe('venusaur,skarmory')
    // without Swampert's water/ground STAB, fire, electric, poison and steel drop out of coverage
    await expect(page.locator('.team-miss .dex-type')).toHaveText(['노말', '불꽃', '전기', '독', '비행', '에스퍼', '고스트', '드래곤', '악', '강철'])
  })

  test('a six-member team fits a phone width, sum column included', async ({ page }) => {
    for (const [width, height] of [[360, 740], [320, 640]]) {
      await page.setViewportSize({ width, height })
      await page.goto('/ko/team?t=swampert,venusaur,skarmory,azumarill,medicham,registeel')
      await expect(page.locator('.team-chip')).toHaveCount(6)
      const wrap = page.locator('.team-grid-wrap')
      const [scroll, client] = await wrap.evaluate((e) => [e.scrollWidth, e.clientWidth])
      expect(scroll).toBeLessThanOrEqual(client)
      const sum = (await page.locator('thead .cov-sum').boundingBox())!
      expect(sum.x + sum.width).toBeLessThanOrEqual(width)
    }
  })

  test('offense names the types the team cannot hit apart from the ones it covers', async ({ page }) => {
    await page.goto('/ko/team?t=swampert,venusaur,skarmory,azumarill')
    const miss = page.locator('.team-miss')
    const hit = page.locator('.team-hit')
    await expect(miss.locator('h4')).toHaveText('약점을 못 찌르는 타입4')
    await expect(miss.locator('.dex-type')).toHaveText(['노말', '비행', '에스퍼', '고스트'])
    for (const badge of await miss.locator('.dex-type').all()) await expect(badge).toBeVisible()
    await expect(hit.locator('h4')).toHaveText('커버하는 타입14')

    const missed = await miss.locator('.dex-type').allTextContents()
    const covered = await hit.locator('.dex-type').allTextContents()
    expect(covered).toHaveLength(14)
    expect(covered).toContain('물')
    // two disjoint groups that together name all 18 types exactly once
    expect(missed.length + covered.length).toBe(18)
    expect(new Set([...missed, ...covered]).size).toBe(18)
    // the heading no longer repeats the covered count as "n/18"
    await expect(page.locator('.team-off h3')).not.toContainText('/18')
  })

  test('offense says so when a group is empty', async ({ page }) => {
    await page.goto('/en/team?t=snorlax') // Normal STAB hits nothing super-effectively
    await expect(page.locator('.team-miss .dex-type')).toHaveCount(18)
    await expect(page.locator('.team-hit .dex-type')).toHaveCount(0)
    await expect(page.locator('.team-hit .team-none')).toHaveText('No type is hit super-effectively')
    await page.goto('/en/team?t=swampert,mamoswine,machamp,gengar,venusaur,togekiss')
    await expect(page.locator('.team-hit .dex-type')).toHaveCount(18)
    await expect(page.locator('.team-miss .team-none')).toHaveText('Your team hits every type super-effectively')
  })
})

test.describe('type chart', () => {
  test('renders the 18×18 matrix and reads out a clicked cell', async ({ page }) => {
    await page.goto('/ko/type')
    await expect(page.locator('.matrix td[data-a]')).toHaveCount(324)
    await page.locator('td[data-a="water"][data-d="fire"]').click()
    await expect(page.locator('.type-readout')).toContainText('×1.6')
  })

  test('neutral (×1) cells are blank; only the other three draw an icon', async ({ page }) => {
    await page.goto('/ko/type')
    const neutral = page.locator('.matrix td[data-eff="netural"]')
    expect(await neutral.count()).toBeGreaterThan(200)
    await expect(neutral.locator('img')).toHaveCount(0)
    const marked = await page.locator('.matrix td:not([data-eff="netural"])').count()
    await expect(page.locator('.matrix td:not([data-eff="netural"]) img')).toHaveCount(marked)
    // the cell still has its name for assistive tech
    await expect(page.locator('td[data-a="normal"][data-d="fire"]')).toHaveAttribute(
      'aria-label',
      '노말 → 불꽃: 보통',
    )
    await expect(page.locator('.type-legend')).toContainText('빈칸 = 보통 ×1')
    await page.goto('/en/type')
    await expect(page.locator('.type-legend')).toContainText('Blank = Neutral ×1')
  })

  // The phone's own width (touch project) and the narrowest supported phone; on the
  // desktop project the first pass checks the wide layout doesn't overflow either.
  test('on a phone all 18 columns fit the screen, with no sideways scroll', async ({ page }) => {
    for (const width of [page.viewportSize()!.width, 360]) {
      await page.setViewportSize({ width, height: 740 })
      await page.goto('/ko/type')
      const main = page.locator('.main')
      const { scrollWidth, clientWidth } = await main.evaluate((m) => ({
        scrollWidth: m.scrollWidth,
        clientWidth: m.clientWidth,
      }))
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth)
      const heads = await page
        .locator('.matrix thead th[data-d]')
        .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as DOMRect))
      expect(heads).toHaveLength(18)
      for (const b of heads) {
        expect(b.left).toBeGreaterThanOrEqual(0)
        expect(b.right).toBeLessThanOrEqual(width + 0.5)
      }
      // the last column's cells are on screen too
      const last = (await page.locator('td[data-a="fairy"][data-d="fairy"]').boundingBox())!
      expect(last.x + last.width).toBeLessThanOrEqual(width + 0.5)
      // the readout sits above the matrix
      const ro = (await page.locator('.type-readout').boundingBox())!
      const table = (await page.locator('.matrix').boundingBox())!
      expect(ro.y + ro.height).toBeLessThanOrEqual(table.y)
    }
  })

  test('a row head sums up the attacker, a column head the defender, both read out their cell', async ({
    page,
    isMobile,
  }) => {
    await page.goto('/ko/type')
    const readout = page.locator('.type-readout')
    const press = (sel: string) => (isMobile ? page.locator(sel).tap() : page.locator(sel).click())
    const fire = 'tbody .type-head[data-a="fire"]'
    const grass = 'thead .type-head[data-d="grass"]'
    const before = (await readout.boundingBox())!

    await press(fire)
    await expect(page.locator(fire)).toHaveAttribute('aria-pressed', 'true')
    await expect(readout).toContainText('불꽃 타입으로 공격할 때')
    // fire hits grass, ice, bug and steel for ×1.6
    const superLine = readout.locator('.ro-line').first()
    await expect(superLine.locator('.ro-types img')).toHaveCount(4)
    await expect(superLine.locator('.ro-types img').first()).toHaveAttribute('alt', '풀')
    await expect(page.locator('.matrix td.sel-a')).toHaveCount(18)

    await press(grass)
    await expect(readout).toContainText('불꽃')
    await expect(readout).toContainText('풀')
    await expect(readout).toContainText('효과적 ×1.6')
    await expect(page.locator('td.sel-cell')).toHaveCount(1)
    await expect(page.locator('td.sel-cell')).toHaveAttribute('data-a', 'fire')

    // releasing the attacker leaves the defender's column summary
    await press(fire)
    await expect(page.locator(fire)).toHaveAttribute('aria-pressed', 'false')
    await expect(readout).toContainText('풀 타입을 공격할 때')
    await expect(page.locator('.matrix td.sel-d')).toHaveCount(18)

    // the readout keeps its height, so the matrix under it doesn't jump
    const after = (await readout.boundingBox())!
    expect(after.height).toBeCloseTo(before.height, 0)

    // tapping outside the matrix clears the selection
    await page.locator('.type-legend').click()
    await expect(readout).toContainText('타입이나 칸을 누르면')
    await expect(page.locator('.matrix.has-sel')).toHaveCount(0)
  })

  test('keyboard: arrows rove cells and heads, Enter picks a head, Escape clears', async ({
    page,
  }) => {
    await page.goto('/en/type')
    const readout = page.locator('.type-readout')
    await page.locator('td[data-a="normal"][data-d="normal"]').focus()
    await expect(readout).toContainText('Normal → Normal')
    await page.keyboard.press('ArrowRight')
    await expect(page.locator('td[data-a="normal"][data-d="fire"]')).toBeFocused()
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowLeft')
    await expect(page.locator('tbody .type-head[data-a="normal"]')).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(page.locator('tbody .type-head[data-a="fire"]')).toBeFocused()
    // the defender picked by the last focused cell stays: fire → normal
    await page.keyboard.press('Enter')
    await expect(page.locator('tbody .type-head[data-a="fire"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(readout).toContainText('Fire → Normal')
    await expect(readout).toContainText('Neutral ×1')
    await page.keyboard.press('Escape')
    await expect(page.locator('.matrix.has-sel')).toHaveCount(0)
    await expect(readout).toContainText('Tap a type or a cell')
    await page.keyboard.press('Enter')
    await expect(readout).toContainText('Fire attacking')
    // one tab stop for the whole grid
    await expect(page.locator('.matrix [tabindex="0"]')).toHaveCount(1)
  })
})

test.describe('navigation', () => {
  const current = (page: Page) => page.locator('.nav-link[aria-current="page"]')

  test('marks the current page (built pages are served with a trailing slash)', async ({ page }) => {
    await page.goto('/ko/pokemon?p=swampert')
    await expect(current(page)).toHaveText('포켓몬')
    await page.goto('/ko/type')
    await expect(current(page)).toHaveText('상성표')
    await page.goto('/en/team')
    await expect(current(page)).toHaveText('Team')
  })

  test('both move charts mark the one chart item, which links to the charged chart', async ({ page }) => {
    for (const path of ['/ko', '/ko/fast']) {
      await page.goto(path)
      await expect(current(page)).toHaveCount(1)
      await expect(current(page)).toHaveText('기술 차트')
      await expect(current(page)).toHaveAttribute('href', '/ko')
    }
    await expect(page.locator('.nav-link')).toHaveText(['기술 차트', '기술 도감', '포켓몬', '팀', '상성표'])
    await page.goto('/en/fast')
    await expect(current(page)).toHaveText('Charts')
  })

  test('one set of links: a bottom tab bar on touch, header tabs on desktop', async ({ page, isMobile }) => {
    await page.goto('/ko/fast')
    const links = page.locator('.nav-link')
    await expect(links).toHaveCount(5)
    const vp = page.viewportSize()!
    const header = (await page.locator('.brand').boundingBox())!
    const main = (await page.locator('.main').boundingBox())!
    const boxes = await links.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as DOMRect))
    for (const b of boxes) {
      // every link wholly on screen: nothing scrolled or clipped away
      expect(b.left).toBeGreaterThanOrEqual(0)
      expect(b.right).toBeLessThanOrEqual(vp.width + 0.5)
      expect(b.width).toBeGreaterThan(0)
      if (isMobile) {
        expect(b.top).toBeGreaterThanOrEqual(main.y + main.height - 1) // under the scrolling content
        expect(b.bottom).toBeGreaterThan(vp.height - 2) // flush with the screen's bottom
        expect(b.height).toBeGreaterThanOrEqual(44)
      } else {
        expect(b.bottom).toBeLessThanOrEqual(main.y + 1) // in the header, above the content
        expect(b.top).toBeLessThan(header.y + header.height)
      }
    }
    if (isMobile) {
      const bar = page.locator('.nav-links')
      expect(await bar.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0)
      // the language switch stays in the header, not in the tab bar
      expect((await page.locator('.lang').boundingBox())!.y).toBeLessThan(main.y)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
  })

  test('the language switch is a pair of text links that keep the page', async ({ page }) => {
    await page.goto('/ko/fast')
    const lang = page.getByRole('group', { name: '언어' })
    await expect(lang.getByRole('link')).toHaveText(['한국어', 'English'])
    await expect(lang.getByRole('link', { name: '한국어' })).toHaveAttribute('aria-current', 'true')
    await expect(lang.locator('img')).toHaveCount(0)
    await lang.getByRole('link', { name: 'English' }).click()
    await expect(page).toHaveURL(/\/en\/fast\/?$/)
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.locator('.axis-title').first()).toHaveText('DPT')
    const en = page.getByRole('group', { name: 'Language' })
    await expect(en.getByRole('link', { name: 'English' })).toHaveAttribute('aria-current', 'true')
    await expect(current(page)).toHaveText('Charts')
    await en.getByRole('link', { name: '한국어' }).click()
    await expect(page).toHaveURL(/\/ko\/fast\/?$/)
    await expect(page.locator('html')).toHaveAttribute('lang', 'ko')
  })

  test('the language switch carries the selection (?p= ?t=) over', async ({ page }) => {
    await page.goto('/ko/team?t=swampert,venusaur')
    await expect(page.locator('.team-chip')).toHaveCount(2)
    await page.getByRole('group', { name: '언어' }).getByRole('link', { name: 'English' }).click()
    await expect(page).toHaveURL(/\/en\/team\/?\?/)
    expect(new URL(page.url()).searchParams.get('t')).toBe('swampert,venusaur')
    await expect(page.locator('.team-chip')).toHaveCount(2)

    await page.goto('/ko/pokemon?p=swampert')
    await page.getByRole('group', { name: '언어' }).getByRole('link', { name: 'English' }).click()
    await expect(page).toHaveURL(/\/en\/pokemon\/?\?/)
    expect(new URL(page.url()).searchParams.get('p')).toBe('swampert')
    await expect(page.getByText('Swampert').first()).toBeVisible()
  })
})
