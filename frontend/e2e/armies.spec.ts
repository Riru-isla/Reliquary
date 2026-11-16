import { expect, test, type Page } from '@playwright/test'

// Runs on Playwright's own stack (fresh reliquary_e2e database with the demo seed).
// 03-workbench "Phase 03c", done when: an army with its concept and a palette of paints
// and a colour name, a project in it (breadcrumbs start at the army), and a note with a
// photo on the army, also found in Workbench → Notes.
const EMAIL = process.env.E2E_EMAIL ?? 'demo@example.com'
const PASSWORD = process.env.E2E_PASSWORD ?? 'reliquary-demo'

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

test('an army with its concept and palette, a project in it, and a note on it', async ({
  page,
}, testInfo) => {
  test.setTimeout(90_000)
  const id = `${testInfo.project.name}-army-${Date.now()}`
  await signIn(page)

  // The army: name, concept, a paint and a colour name in the palette.
  await page.goto('/workbench?view=armies')
  await page.locator('[data-test="new"]').click()
  await page.locator('#army-name').fill(`Black Iyanden ${id}`)
  await page.locator('#army-concept').fill('Black and yellow is the thread.')
  await page.locator('#army-paint').fill('Parch')
  await page
    .getByRole('option', { name: /Parchment/ })
    .first()
    .click()
  await page.locator('[data-test="add-colour-name"]').click()
  await page.locator('[data-test="palette-label"]').fill('cream')
  await page.locator('[data-test="palette-role"]').nth(1).fill('armour (Exodites)')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Black Iyanden ${id}`)
  await expect(page.locator('[data-test="palette"]')).toContainText('Parchment')
  await expect(page.locator('[data-test="palette"]')).toContainText('creamarmour (Exodites)')

  // A new project, started from the army, is in it; its breadcrumbs start at the army.
  await page.locator('[data-test="army-add-project"]').click()
  await page.locator('[data-test="army-new-project"]').click()
  await page.getByLabel('Name', { exact: true }).fill(`Exodites ${id}`)
  await page.getByRole('button', { name: 'Save' }).click()
  const crumbs = page.getByRole('navigation', { name: 'Where you are' })
  await expect(crumbs).toHaveText(`Black Iyanden ${id}`)
  await crumbs.getByRole('link').click()
  await expect(page.locator('[data-test="army-projects"]')).toContainText(`Exodites ${id}`)
  await expect(page.locator('[data-test="progress"]')).toContainText('1 project')

  // A note with a photo on the army, on its page and in Workbench → Notes.
  await page.locator('[data-test="army-add-note"]').click()
  const editor = page.locator('[data-test="note-editor"]')
  await editor.locator('[data-test="photo-input"]').setInputFiles({
    name: 'harlequin.jpg',
    mimeType: 'image/jpeg',
    buffer: PHOTO,
  })
  await expect(editor.locator('[data-test="note-photos"] img')).toHaveCount(1)
  await editor.locator('#note-body').fill(`${id}: one Harlequin leg in yellow and black diamonds`)
  await editor.locator('[data-test="note-save"]').click()
  await expect(page.locator('[data-test="army-notes"]')).toContainText('Harlequin leg')

  await page.goto('/workbench?view=notes')
  await page.locator('[data-test="notes-search"]').fill('harlequin')
  const found = page.locator('[data-test="note-list"] > li', { hasText: id })
  await expect(found).toContainText(`Black Iyanden ${id}`)
  await found.locator('[data-test="note-place-link"]').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Black Iyanden ${id}`)
})
