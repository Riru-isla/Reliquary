import { expect, test, type Page } from '@playwright/test'

// Runs on Playwright's own stack (fresh reliquary_e2e database with the demo seed).
// 01-collection, "attention bell": a quick stub shows up behind the bell, its page
// marks what's missing, and completing it takes it out of the list.
const EMAIL = process.env.E2E_EMAIL ?? 'demo@example.com'
const PASSWORD = process.env.E2E_PASSWORD ?? 'reliquary-demo'

// A plain JPEG (a valid baseline JPEG header is enough for the uploader).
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

test('a quick stub waits behind the bell until its details are filled in', async ({
  page,
}, testInfo) => {
  // eslint-disable-next-line playwright/no-skipped-test -- the bell is desktop-only for now
  test.skip(testInfo.project.name === 'phone', 'the bell is on the desktop rail only, for now')
  const name = `Dragon rider ${Date.now()}`
  await signIn(page)

  // A model with just a name.
  await page.goto('/collection/models/new')
  await page.locator('#model-name').fill(name)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name })).toBeVisible()
  const modelUrl = page.url()

  // The bell, at the bottom of the rail next to More, has its quiet dot and lists it.
  const nav = page.getByRole('navigation', { name: 'Main navigation' })
  const bell = nav.locator('[data-test="attention-bell"]')
  await expect(nav.locator('.app-nav__footer')).toContainText('More')
  await expect(bell.locator('[data-test="attention-bell-dot"]')).toBeVisible()
  await page.goto('/paints')
  await bell.click()
  const entry = page.locator('[data-test="attention-models"] a', { hasText: name })
  await expect(entry).toContainText('Missing: photo, game, faction')
  await entry.click()
  await expect(page).toHaveURL(modelUrl)
  await expect(page.locator('[data-test="attention-panel"]')).toBeHidden()

  // The page marks what's missing, and says why on hover.
  const dots = page.locator('[data-test="attention-dot"]')
  await expect(dots).toHaveCount(2)
  await dots.first().hover()
  await expect(page.getByRole('tooltip')).toContainText('Add its game and faction to complete')

  // Game and faction on the form (created inline), then a photo on the page.
  await page.locator('[data-test="edit"]').click()
  for (const [level, value] of [
    ['game', `Skirmish ${name}`],
    ['faction', `Aeldari ${name}`],
  ]) {
    await page.locator(`[data-test="add-${level}"]`).click()
    await page.locator(`[data-test="new-${level}"] input`).fill(value!)
    await page.locator(`[data-test="new-${level}"]`).getByRole('button', { name: 'Create' }).click()
    await expect(page.locator(`#model-${level}`)).toContainText(value!)
  }
  await expect(page.locator('[data-test="attention-dot"]')).toHaveCount(1) // the photo hint
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page).toHaveURL(modelUrl)
  await expect(page.locator('[data-test="attention-dot"]')).toHaveCount(1) // only Photos now

  await page.locator('[data-test="photo-input"]').setInputFiles({
    name: 'rider.jpg',
    mimeType: 'image/jpeg',
    buffer: PHOTO,
  })
  await expect(page.getByText(`${name} is complete and left your alerts`)).toBeVisible()
  await expect(page.locator('[data-test="attention-dot"]')).toHaveCount(0)

  await bell.click()
  await expect(page.locator('[data-test="attention-panel"]')).toBeVisible()
  await expect(page.locator('[data-test="attention-panel"]')).not.toContainText(name)
})
