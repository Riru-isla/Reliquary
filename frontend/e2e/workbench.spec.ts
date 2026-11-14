import { expect, test, type Page } from '@playwright/test'

// Runs on Playwright's own stack (fresh reliquary_e2e database with the demo seed).
// 03-workbench "Done when": upload a photo, drop numbered pins, attach a recipe to
// each, and push the missing paints to the shopping list.
const EMAIL = process.env.E2E_EMAIL ?? 'demo@example.com'
const PASSWORD = process.env.E2E_PASSWORD ?? 'reliquary-demo'

// A plain 600×800 JPEG (a valid baseline JPEG header is enough for the uploader).
const PHOTO = Buffer.from(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==',
  'base64',
)

async function signIn(page: Page) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(EMAIL)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/collection/)
}

test('photo, numbered pins, a recipe on each part, missing paints to the wishlist', async ({
  page,
}, testInfo) => {
  test.setTimeout(90_000) // a long flow: project, kit, scheme, photo, pins, two recipes
  const id = `${testInfo.project.name}-${Date.now()}`
  await signIn(page)

  // A project with one Ember Knight, painted with a new scheme.
  await page.goto('/workbench/projects/new')
  await page.getByLabel('Name', { exact: true }).fill(`E2E project ${id}`)
  await page.getByRole('button', { name: 'Save' }).click()
  await page.locator('[data-test="add-kit"]').click()
  await page.locator('#kit-model').fill('Ember Knight')
  await page.getByRole('option', { name: 'Ember Knight' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Add' }).click()
  await page.locator('[data-test="kits"]').getByText('Ember Knight').click()
  await page.locator('[data-test="create-scheme"]').click()
  await expect(page).toHaveURL(/workbench\/schemes\/\d+\?kit=\d+/)

  // Two parts inside the whole kit.
  const root = page.locator('[data-test^="part-row-"]').first()
  await root.getByRole('button').first().click()
  for (const part of ['Armour', 'Cloak']) {
    await page.locator('[data-test="add-part"] input').fill(part)
    await page.locator('[data-test="add-part"] button').click()
    await expect(page.getByRole('button', { name: new RegExp(`^${part}`) })).toBeVisible()
  }

  // A photo of the whole kit, with numbered pins for both parts.
  await page.locator('[data-test="part-panel"] [data-test="photo-input"]').setInputFiles({
    name: 'kit.jpg',
    mimeType: 'image/jpeg',
    buffer: PHOTO,
  })
  const photo = page.locator('[data-test="pin-frame"]')
  await expect(photo).toBeVisible()
  for (const [index, name] of ['Armour', 'Cloak'].entries()) {
    await page
      .locator('[data-test="pin-targets"]')
      .getByRole('button', { name: `${index + 1}. ${name}` })
      .click()
    await photo.scrollIntoViewIfNeeded()
    const box = (await photo.boundingBox())!
    await photo.click({ position: { x: box.width * (0.3 + index * 0.3), y: box.height * 0.3 } })
    await expect(photo.getByRole('button', { name: String(index + 1), exact: true })).toBeVisible()
  }

  // A recipe on each part; the Cloak uses a paint the demo account doesn't own.
  const addRecipe = async (part: string, paint: string) => {
    await page.getByRole('button', { name: new RegExp(`^${part}`) }).click()
    await page.locator('[data-test="new-recipe-for-part"]').click()
    await expect(page.getByRole('heading', { name: 'New recipe' })).toBeVisible()
    await page.getByLabel('Name', { exact: true }).fill(`${part} ${id}`)
    await page.getByPlaceholder('Search your paints').first().fill(paint.split(' ')[0]!)
    await page
      .getByRole('option', { name: new RegExp(paint) })
      .first()
      .click()
    await page.getByRole('button', { name: 'Save' }).click()
  }
  const expectRecipeOn = (part: string) =>
    expect(page.getByRole('button', { name: new RegExp(`^${part}.*${part} ${id}`) })).toBeVisible()

  await addRecipe('Armour', 'Old Brass')
  await expectRecipeOn('Armour')
  await addRecipe('Cloak', 'Blood Glaze')
  await page.getByRole('button', { name: 'Not now' }).click() // the wishlist is offered when saving
  await expectRecipeOn('Cloak')

  // On the painting screen: pins, recipes, and the missing paint pushed to the wishlist.
  await page.getByRole('link', { name: 'Back' }).click()
  await expect(page.locator('[data-test="pin-frame"]').getByRole('button')).toHaveCount(2)
  await expect(page.locator('[data-test="missing"]')).toContainText("1 paint you don't own")
  await page.locator('[data-test="add-missing"]').click()
  // The phone and desktop runs share one database: whichever runs second finds the
  // paint already on the wishlist, and the app says so.
  await expect(
    page.getByText(/Added 1 paint to your wishlist|These paints are already on your wishlist/),
  ).toBeVisible()

  await page.goto('/paints?view=wishlist')
  await expect(
    page.locator('[data-test="wishlist-item"]', { hasText: 'Blood Glaze' }),
  ).toBeVisible()
})

test("a model that isn't in the collection yet is created from Add models", async ({
  page,
}, testInfo) => {
  const id = `${testInfo.project.name}-${Date.now()}`
  await signIn(page)

  await page.goto('/workbench/projects/new')
  await page.getByLabel('Name', { exact: true }).fill(`E2E quick add ${id}`)
  await page.getByRole('button', { name: 'Save' }).click()
  await page.locator('[data-test="add-kit"]').click()

  const dialog = page.getByRole('dialog')
  await page.locator('#kit-model').fill(`Dragon rider ${id}`)
  await page.getByRole('option', { name: `New model “Dragon rider ${id}”` }).click()
  await expect(dialog.locator('[data-test="new-model"]')).toContainText('as a new model')

  // Classify it right away, creating the game inline: the dialog stays open.
  await dialog.locator('[data-test="add-details"]').click()
  await dialog.locator('[data-test="add-game"]').click()
  await dialog.locator('[data-test="new-game"] input').fill(`Skirmish ${id}`)
  await dialog.locator('[data-test="new-game"]').getByRole('button', { name: 'Create' }).click()
  await expect(dialog.locator('#kit-game')).toContainText(`Skirmish ${id}`)
  await expect(page.locator('[data-test="kits"]')).not.toContainText(`Dragon rider ${id}`)

  await dialog.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.locator('[data-test="kits"]')).toContainText(`Dragon rider ${id}`)

  // It's in the collection now, with its game.
  await page.goto(`/collection?view=models`)
  await page
    .getByPlaceholder(/Search/)
    .first()
    .fill(`Dragon rider ${id}`)
  await expect(page.getByText(`Dragon rider ${id}`)).toBeVisible()
})
