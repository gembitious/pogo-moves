import { expect, param, test } from './fixtures'

test.describe('move charts', () => {
  test('charged chart renders points, axes and its iso-curve legend', async ({ page }) => {
    await page.goto('/ko')
    await expect(page.locator('.chart-svg')).toBeVisible()
    expect(await page.locator('.chart .chip').count()).toBeGreaterThan(20)
    await expect(page.locator('.legend-item')).toHaveText(['DPE/에너지 = 1/35'])
    await expect(page.locator('.axis-title').first()).toHaveText('에너지')
  })

  test('the English chart keeps the English axis word', async ({ page }) => {
    await page.goto('/en')
    await expect(page.locator('.axis-title').first()).toHaveText('Energy')
    await expect(page.locator('.legend-item')).toHaveText(['DPE/Energy = 1/35'])
  })

  test('fast chart uses the DPT / EPT axes with three curves', async ({ page }) => {
    await page.goto('/ko/fast')
    await expect(page.locator('.axis-title').first()).toHaveText('DPT')
    await expect(page.locator('.legend-item')).toHaveCount(3)
  })

  test('PvE segment swaps the charged chart to DPS × DPE', async ({ page }) => {
    await page.goto('/ko')
    const mode = page.getByRole('group', { name: '모드' })
    const pvp = mode.getByRole('button', { name: 'PvP', exact: true })
    const pve = mode.getByRole('button', { name: 'PvE', exact: true })
    // Both options are on screen; the current one is pressed.
    await expect(pvp).toHaveAttribute('aria-pressed', 'true')
    await expect(pve).toHaveAttribute('aria-pressed', 'false')
    await pve.click()
    await expect(pve).toHaveAttribute('aria-pressed', 'true')
    await expect(pvp).toHaveAttribute('aria-pressed', 'false')
    await expect(page.locator('.axis-title').first()).toHaveText('DPS')
    await expect(page.locator('.legend-item')).toHaveCount(3)
    await pvp.click()
    await expect(page.locator('.axis-title').first()).toHaveText('에너지')
  })

  test('the fast chart has no PvP / PvE segment', async ({ page }) => {
    await page.goto('/ko/fast')
    await expect(page.getByRole('group', { name: '보기' })).toBeVisible()
    await expect(page.getByRole('group', { name: '모드' })).toHaveCount(0)
  })

  test('the fast / charged segment links between the two chart pages', async ({ page }) => {
    await page.goto('/ko')
    const cat = page.getByRole('navigation', { name: '기술 분류' })
    await expect(cat.getByRole('link', { name: '스페셜' })).toHaveAttribute('aria-current', 'page')
    await expect(cat.getByRole('link', { name: '노말' })).not.toHaveAttribute('aria-current')
    await cat.getByRole('link', { name: '노말' }).click()
    await expect(page).toHaveURL(/\/ko\/fast\/?$/)
    await expect(page.locator('.axis-title').first()).toHaveText('DPT')
    await expect(cat.getByRole('link', { name: '노말' })).toHaveAttribute('aria-current', 'page')
    await cat.getByRole('link', { name: '스페셜' }).click()
    await expect(page).toHaveURL(/\/ko\/?$/)
    await expect(page.locator('.axis-title').first()).toHaveText('에너지')
  })

  test('the fast / charged switch keeps the selected Pokémon', async ({ page }) => {
    await page.goto('/ko/fast?p=swampert')
    await expect(page.locator('.poke-sel-name')).toHaveText('대짱이')
    await page.getByRole('navigation', { name: '기술 분류' }).getByRole('link', { name: '스페셜' }).click()
    await expect(page).toHaveURL(/\/ko\/?\?p=swampert$/)
    await expect(page.locator('.poke-sel-name')).toHaveText('대짱이')
    await expect(page.locator('.chart .chip.hl').first()).toBeVisible()
  })

  test('type filter narrows the list view; "all" resets it', async ({ page }) => {
    await page.goto('/ko')
    const view = page.getByRole('group', { name: '보기' })
    await view.getByRole('button', { name: '리스트' }).click()
    await expect(view.getByRole('button', { name: '리스트' })).toHaveAttribute('aria-pressed', 'true')
    await expect(view.getByRole('button', { name: '차트' })).toHaveAttribute('aria-pressed', 'false')
    // The list shows the localized energy column too.
    await expect(page.locator('.move-list thead')).toContainText('에너지')
    const rows = page.locator('.move-list table').first().locator('tbody tr')
    const all = await rows.count()
    expect(all).toBeGreaterThan(100)
    const types = page.getByRole('group', { name: '타입 필터' })
    const water = types.getByRole('button', { name: '물', exact: true })
    await water.click()
    await expect(water).toHaveAttribute('aria-pressed', 'true')
    const waterRows = await rows.count()
    expect(waterRows).toBeGreaterThan(0)
    expect(waterRows).toBeLessThan(all)
    // A second type adds to the filter.
    await types.getByRole('button', { name: '불꽃', exact: true }).click()
    expect(await rows.count()).toBeGreaterThan(waterRows)
    await types.getByRole('button', { name: '전체', exact: true }).click()
    await expect(water).toHaveAttribute('aria-pressed', 'false')
    await expect(rows).toHaveCount(all)
  })

  test('the list view shows every column without sideways scrolling', async ({ page }) => {
    await page.goto('/ko')
    await page.getByRole('group', { name: '보기' }).getByRole('button', { name: '리스트' }).click()
    const list = page.locator('.move-list')
    await expect(list.locator('thead')).toContainText('DPE')
    const { scroll, client } = await list.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }))
    expect(scroll).toBeLessThanOrEqual(client)
  })

  test('the move panel is a bottom sheet over the tab bar on phones, a dialog box on desktop', async ({ page, isMobile }) => {
    await page.goto('/ko?m=earthquake')
    const panel = page.getByRole('dialog')
    await expect(panel).toBeVisible()
    const sheet = (await panel.boundingBox())!
    const viewport = page.viewportSize()!
    const bottom = Math.round(sheet.y + sheet.height)
    if (isMobile) {
      // flush with the bottom edge and as wide as the screen, i.e. covering the tab bar
      expect(bottom).toBe(viewport.height)
      expect(Math.round(sheet.width)).toBe(viewport.width)
    } else {
      expect(bottom).toBeLessThan(viewport.height)
      expect(sheet.width).toBeLessThan(viewport.width / 2)
    }
    // the nav sits under the scrim either way, so it can't be clicked through the panel
    const box = (await page.locator('.nav-link').first().boundingBox())!
    const covered = await page.evaluate(
      ([x, y]) => document.elementFromPoint(x, y)?.closest('.panel-backdrop') != null,
      [box.x + box.width / 2, box.y + box.height / 2],
    )
    expect(covered).toBe(true)
  })

  test('?m= restores the open move panel; closing it clears the param', async ({ page }) => {
    await page.goto('/ko?m=acid_spray')
    const panel = page.getByRole('dialog')
    await expect(panel).toBeVisible()
    await expect(panel.locator('.panel-head')).toHaveText('애시드봄')
    await panel.locator('.panel-close').click()
    await expect(panel).toBeHidden()
    expect(param(page.url(), 'm')).toBeNull()
  })

  test('the move panel lists the Pokémon that learn the move', async ({ page, isMobile }) => {
    await page.goto('/ko/fast?m=counter')
    const panel = page.getByRole('dialog')
    // Touch devices get the stats first and reveal the list on request.
    if (isMobile) await panel.locator('.panel-show-mons').click()
    await expect(panel.locator('.poke-card').first()).toBeVisible()
    expect(await panel.locator('.poke-card').count()).toBeGreaterThan(5)
    await expect(panel.locator('.panel-details')).toHaveAttribute('href', '/ko/move?m=counter')
  })

  test('a cluster of overlapping moves opens a popover to pick from', async ({ page, isMobile }) => {
    await page.goto('/ko')
    const cluster = page.locator('.chart .chip.cluster').nth(2)
    const pop = page.locator('.cluster-pop')
    // One tap opens it on touch (it must not open-then-close); hover does on desktop.
    if (isMobile) await cluster.tap()
    else await cluster.hover()
    await expect(pop).toBeVisible()
    await expect(cluster).toHaveAttribute('aria-expanded', 'true')
    if (isMobile) {
      await cluster.tap() // a second tap closes it again
      await expect(pop).toBeHidden()
      await cluster.tap()
    }
    await pop.locator('.cluster-pop-item').first().click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(pop).toBeHidden()
    expect(param(page.url(), 'm')).not.toBeNull()
  })

  test('picking a move from search opens its panel and writes ?m=', async ({ page }) => {
    await page.goto('/ko')
    await page.locator('.poke-input').fill('애시드봄')
    await page.getByRole('option', { name: /애시드봄/ }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    expect(param(page.url(), 'm')).toBe('acid_spray')
  })

  test('?p= restores the selected Pokémon and highlights its moves', async ({ page }) => {
    await page.goto('/ko/fast?p=swampert')
    await expect(page.locator('.poke-sel-name')).toHaveText('대짱이')
    await expect(page.locator('.chart .chip.hl').first()).toBeVisible()
    await page.locator('.poke-sel-x').click()
    await expect(page.locator('.poke-input')).toBeVisible()
    expect(param(page.url(), 'p')).toBeNull()
  })

  test('English locale renders English move names', async ({ page }) => {
    await page.goto('/en?m=acid_spray')
    await expect(page.getByRole('dialog').locator('.panel-head')).toHaveText('Acid Spray')
  })
})
