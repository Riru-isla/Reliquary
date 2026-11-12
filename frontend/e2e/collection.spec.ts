import { expect, test, type Page } from '@playwright/test'

// Runs against `bin/dev` with the synthetic demo user from `bin/rails db:seed`.
// Names carry a unique suffix, so runs never collide with earlier data.
const EMAIL = process.env.E2E_EMAIL ?? 'demo@example.com'
const PASSWORD = process.env.E2E_PASSWORD ?? 'reliquary-demo'

async function signIn(page: Page) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(EMAIL)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/collection/)
}

test('add a box by hand, buy it, and see what I own', async ({ page }, testInfo) => {
  const id = `${testInfo.project.name}-${Date.now()}`
  const rider = `E2E Rider ${id}`
  const banner = `E2E Banner ${id}`
  await signIn(page)

  // A box with two different models, both new (created as stubs on the spot).
  await page.locator('[data-test="view-switch"]').getByText('Boxes').click()
  await page.getByRole('button', { name: 'New box' }).click()
  await page.getByLabel('Box name').fill(`E2E Box ${id}`)
  for (const name of [rider, banner]) {
    await page.getByRole('combobox', { name: 'Add model' }).fill(name)
    await page.getByText(`New model “${name}”`).click()
    await expect(page.locator('[data-test="lines"]').getByText(name, { exact: true })).toBeVisible()
  }
  const bannerQty = page
    .locator('[data-test="lines"] li')
    .nth(1)
    .getByRole('spinbutton', { name: 'Qty' })
  await bannerQty.fill('2')
  await bannerQty.blur()
  await page.getByRole('button', { name: 'Save' }).click()

  const contents = page.locator('[data-test="contents"]')
  await expect(contents.getByText(rider)).toBeVisible()
  await expect(contents.locator('li').nth(1)).toContainText('×2')

  // "I bought this"
  await page.getByRole('button', { name: 'I bought this' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'I bought this' }).click()
  await expect(page.getByText('Added 3 models to your collection')).toBeVisible()

  // Both owned totals went up.
  await page.getByRole('link', { name: 'Collection' }).first().click()
  await page.getByRole('searchbox', { name: 'Search' }).fill(id)
  const owned = page.locator('[data-test="owned-list"]')
  await expect(owned.locator('li')).toHaveCount(2)
  await expect(owned.locator('li', { hasText: rider })).toContainText('×1')
  await expect(owned.locator('li', { hasText: banner })).toContainText('×2')

  // Removing part of a purchase lowers the total.
  await owned.getByText(banner).click()
  await expect(page.locator('[data-test="owned-total"]')).toHaveText('You own 2')
  await page.locator('[data-test="remove-purchase"]').first().click()
  await page.getByLabel('How many to remove').fill('1')
  await page.getByLabel('Reason').fill('Traded')
  await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click()
  await expect(page.locator('[data-test="owned-total"]')).toHaveText('You own 1')
})
