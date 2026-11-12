import { expect, test, type Page } from '@playwright/test'

// Runs on Playwright's own stack (bin/e2e-server, fresh reliquary_e2e database with
// the demo seed). Names carry a unique suffix so runs never collide.
const EMAIL = process.env.E2E_EMAIL ?? 'demo@example.com'
const PASSWORD = process.env.E2E_PASSWORD ?? 'reliquary-demo'

async function signIn(page: Page) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(EMAIL)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/collection/)
}

test('search a paint, add it to the wishlist, buy it, and see it owned', async ({
  page,
}, testInfo) => {
  const id = `${testInfo.project.name}-${Date.now()}`
  const name = `E2E Teal ${id}`
  await signIn(page)

  // A new paint, created by hand.
  await page.goto('/paints/new')
  await page.locator('[data-test="select-brand"]').click()
  await page.getByRole('option', { name: 'Acme Paints' }).click()
  await page.getByLabel('Name', { exact: true }).fill(name)
  await page.getByLabel('Manufacturer code').fill(`E2E-${Date.now()}`)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name })).toBeVisible()

  // Search first: not owned, not wishlisted yet.
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Paints' })
    .click()
  await page.getByRole('searchbox', { name: 'Search' }).fill(id)
  const row = page.locator('[data-test="paints-list"] li', { hasText: name })
  await expect(row).toHaveCount(1)
  await expect(row.locator('[data-test="owned-badge"]')).toHaveCount(0)

  await row.locator('[data-test="add-wishlist"]').click()
  await expect(page.getByText(`${name} added to your wishlist`)).toBeVisible()
  await expect(row.locator('[data-test="wishlist-badge"]')).toBeVisible()

  // Store mode: tick it off.
  await page.locator('[data-test="view-switch"]').getByText('Wishlist').click()
  const item = page.locator('[data-test="wishlist-item"]', { hasText: name })
  await item.locator('[data-test="bought"]').click()
  await expect(page.getByText(`${name} moved to your paints`)).toBeVisible()
  await expect(item).toHaveCount(0)

  // Now owned, and adding it to the wishlist again warns about the duplicate.
  await page.locator('[data-test="view-switch"]').getByText('Search').click()
  await page.getByRole('searchbox', { name: 'Search' }).fill(id)
  await expect(row.locator('[data-test="owned-badge"]')).toHaveText('×1')
  await row.locator('[data-test="add-wishlist"]').click()
  await expect(page.getByText(`You already own 1 of ${name}`)).toBeVisible()
})

test('import an iOS PaintVault CSV and see the report', async ({ page }, testInfo) => {
  const brand = `E2E Brand ${testInfo.project.name}-${Date.now()}`
  const csv = [
    'brand;range;type;manufacturerCode;name;barcode;collectionQuantity',
    `${brand};Studio;Layer;Z-1;Saffron;;2`,
    `${brand};;Wash;Z-9;Smoke Wash;;0`,
    ';;;;No brand;;1',
  ].join('\n')
  await signIn(page)

  await page.goto('/paints/import')
  await page.locator('[data-test="file-input"]').setInputFiles({
    name: 'paintvault-export.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(`﻿${csv}\n`),
  })

  const report = page.locator('[data-test="report"]')
  await expect(report).toContainText('Import finished: paintvault-export.csv')
  await expect(report).toContainText('Paints created2')
  await expect(report).toContainText('Owned quantities set1')
  await expect(report).toContainText('Line 4 The brand is empty')

  await page.goto('/paints')
  await page.getByRole('searchbox', { name: 'Search' }).fill('Saffron')
  const saffron = page
    .locator('[data-test="paints-list"] li')
    .filter({ hasText: brand })
    .filter({ hasText: 'Saffron' })
  await expect(saffron).toContainText('×2')
})
