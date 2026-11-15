import { expect, test, type Page } from '@playwright/test'

// Runs on Playwright's own stack (fresh reliquary_e2e database with the demo seed).
// 03-workbench "Phase 03b-1" (and its review changes): a photo/note on the Sergeant's
// own page shows in his timeline, on his card and on the project's Notes, and a
// misspelt search finds it and opens his page.
const EMAIL = process.env.E2E_EMAIL ?? 'demo@example.com'
const PASSWORD = process.env.E2E_PASSWORD ?? 'reliquary-demo'

const PHOTO = Buffer.from(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==',
  'base64',
)
const photo = (name: string) => ({ name, mimeType: 'image/jpeg', buffer: PHOTO })

async function signIn(page: Page) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(EMAIL)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/collection/)
}

test('a build note with photos on the Sergeant, found everywhere and by a misspelt search', async ({
  page,
}, testInfo) => {
  test.setTimeout(90_000)
  const id = `${testInfo.project.name}-${Date.now()}`
  const text = `${id}: bolter from the Terminator box, sprue 42`
  await signIn(page)

  // Project › kit › the Sergeant's own page.
  await page.goto('/workbench')
  await page.getByText('Brass Legion starter').first().click()
  await page.locator('[data-test="kits"]').getByText('Cohort Pikeman').first().click()
  await page
    .getByRole('list', { name: 'Miniatures' })
    .locator('[data-test^="miniature-"]', { hasText: 'Sergeant' })
    .click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sergeant')
  const crumbs = page.getByRole('navigation', { name: 'Where you are' })
  await expect(crumbs).toContainText('Brass Legion starter')
  await expect(crumbs).toContainText('Cohort Pikeman')

  // One "Photo/Note": a photo, the text and the build stage.
  await page.locator('[data-test="miniature-add-note"]').click()
  const editor = page.locator('[data-test="note-editor"]')
  await expect(editor.locator('[data-test="note-place"]')).toHaveText('For Sergeant')
  await editor.locator('[data-test="photo-input"]').setInputFiles(photo('bolter.jpg'))
  await expect(editor.locator('[data-test="note-photos"] img')).toHaveCount(1)
  await editor.locator('#note-body').fill(text)
  await editor.locator('#note-stage').click()
  await page.getByRole('option', { name: 'Assembled' }).click()
  await editor.locator('[data-test="note-save"]').click()
  await expect(page.getByText('Note saved')).toBeVisible()
  await expect(page.locator('[data-test="stage-assembled"]')).toContainText(text)

  // The project (through the breadcrumbs): his card shows the photo, and the note is
  // listed with where it belongs.
  await crumbs.getByRole('link', { name: 'Brass Legion starter' }).click()
  const card = page.locator('[data-test="kits"] [data-test^="miniature-"]', { hasText: 'Sergeant' })
  await expect(card.locator('img')).toBeVisible()
  const projectNote = page.locator('[data-test="project-notes"] li', { hasText: id }).first()
  await expect(projectNote).toContainText('Sergeant · Cohort Pikeman · Brass Legion starter')

  // Workbench → Notes: "boltr" (misspelt) still finds it, and it opens the Sergeant.
  await page.goto('/workbench?view=notes')
  await page.locator('[data-test="notes-search"]').fill('boltr')
  const found = page.locator('[data-test="note-list"] > li', { hasText: id })
  await expect(found).toBeVisible()
  await found.locator('[data-test="note-place-link"]').click()
  await expect(page).toHaveURL(/workbench\/kits\/\d+\/miniatures\/\d+/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sergeant')
})
