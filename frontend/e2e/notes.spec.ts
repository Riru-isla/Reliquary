import { expect, test, type Page } from '@playwright/test'

// Runs on Playwright's own stack (fresh reliquary_e2e database with the demo seed).
// 03-workbench "Phase 03b-1", done when: a photo and a build note on the Sergeant
// show on his card, in his panel, on the project's Notes and in Workbench → Notes,
// and a misspelt search finds the note.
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

  // The painting screen, with the Sergeant selected.
  await page.goto('/workbench')
  await page.getByText('Brass Legion starter').first().click()
  await page.locator('[data-test="kits"]').getByText('Cohort Pikeman').first().click()
  const strip = page.getByRole('list', { name: 'Miniatures' })
  await strip.locator('[data-test^="miniature-"]', { hasText: 'Sergeant' }).click()

  // A photo of the Sergeant, then a note with its own photo and the build stage.
  await page.locator('[data-test="kit-photo-input"]').setInputFiles(photo('sergeant.jpg'))
  await expect(page.getByText('Photo added to Sergeant')).toBeVisible()
  await page.locator('[data-test="open-note"]').click()
  const editor = page.locator('[data-test="note-editor"]')
  await expect(editor.locator('[data-test="note-place"]')).toHaveText(
    'For Sergeant · Cohort Pikeman',
  )
  await editor.locator('#note-body').fill(text)
  await editor.locator('#note-stage').click()
  await page.getByRole('option', { name: 'Assembled' }).click()
  await editor.locator('[data-test="photo-input"]').setInputFiles(photo('bolter.jpg'))
  await expect(editor.locator('[data-test="note-photos"] img')).toHaveCount(1)
  await editor.locator('[data-test="note-save"]').click()
  await expect(page.getByText('Note saved')).toBeVisible()
  await expect(page.locator('[data-test="note-chips"]')).toContainText(id)

  // His panel: the note under "Assembled".
  await page.locator('[data-test="miniature-details"]').click()
  await expect(page.locator('[data-test="stage-assembled"]')).toContainText(text)
  await page.keyboard.press('Escape')

  // The project: his card shows a photo, and the note is listed with where it belongs.
  await page.getByRole('link', { name: 'Back' }).click()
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
  await expect(page).toHaveURL(/workbench\/kits\/\d+\?miniature=\d+/)
  await expect(
    page.getByRole('list', { name: 'Miniatures' }).locator('[aria-pressed="true"]'),
  ).toContainText('Sergeant')
})
