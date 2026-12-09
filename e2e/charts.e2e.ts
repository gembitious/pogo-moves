import { expect, param, test } from './fixtures'

test.describe('move charts', () => {
  test('charged chart renders points, axes and its iso-curve legend', async ({ page }) => {
    await page.goto('/ko')
    await expect(page.locator('.chart-svg')).toBeVisible()
    expect(await page.locator('.chart .chip').count()).toBeGreaterThan(20)
    await expect(page.locator('.legend-item')).toHaveCount(1)
    await expect(page.locator('.axis-title').first()).toHaveText('Energy')
  })

  test('fast chart uses the DPT / EPT axes with three curves', async ({ page }) => {
    await page.goto('/ko/fast')
    await expect(page.locator('.axis-title').first()).toHaveText('DPT')
    await expect(page.locator('.legend-item')).toHaveCount(3)
  })

  test('PvE toggle swaps the charged chart to DPS × DPE', async ({ page }) => {
    await page.goto('/ko')
    await page.getByRole('button', { name: 'PvE', exact: true }).click()
    await expect(page.locator('.axis-title').first()).toHaveText('DPS')
    await expect(page.locator('.legend-item')).toHaveCount(3)
  })

  test('type filter narrows the list view', async ({ page }) => {
    await page.goto('/ko')
    await page.getByRole('button', { name: '리스트' }).click()
    const rows = page.locator('.move-list table').first().locator('tbody tr')
    const all = await rows.count()
    expect(all).toBeGreaterThan(100)
    await page.locator('.type-btn[title="물"]').click()
    const water = await rows.count()
    expect(water).toBeGreaterThan(0)
    expect(water).toBeLessThan(all)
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
