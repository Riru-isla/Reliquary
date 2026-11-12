import { expect, test } from '@playwright/test'

// Runs against `bin/dev` with the synthetic demo user from `bin/rails db:seed`.
const EMAIL = process.env.E2E_EMAIL ?? 'demo@example.com'
const PASSWORD = process.env.E2E_PASSWORD ?? 'reliquary-demo'

test('login, see the empty collection, and log out', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/login/)
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()

  await page.getByLabel('Email').fill(EMAIL)
  await page.getByLabel('Password').fill('wrong-password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('alert')).toHaveText("That email and password don't match.")

  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()

  await expect(page).toHaveURL(/\/collection$/)
  await expect(page.getByRole('heading', { name: 'Your collection is empty' })).toBeVisible()
  await expect(page.locator('html')).toHaveClass(/app-dark/)

  // A reload keeps the session (HttpOnly cookie).
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Collection', level: 1 })).toBeVisible()

  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'More' })
    .click()
  await expect(page.getByText(`Signed in as ${EMAIL}`)).toBeVisible()
  await page.getByRole('button', { name: 'Sign out' }).click()

  await expect(page).toHaveURL(/\/login/)
  await page.goto('/collection')
  await expect(page).toHaveURL(/\/login\?redirect=\/collection/)
})

test('the PWA is installable', async ({ page, browserName }) => {
  // Needs a production build with its service worker: `npm run build-only && npm run preview`.
  /* eslint-disable playwright/no-skipped-test -- runs only against a production build, on Chromium */
  test.skip(!process.env.PWA_BASE_URL, 'Set PWA_BASE_URL to the vite preview URL')
  test.skip(browserName !== 'chromium', 'Installability is checked through Chrome DevTools')
  /* eslint-enable playwright/no-skipped-test */

  await page.goto(`${process.env.PWA_BASE_URL}/login`)
  const manifest = await (
    await page.request.get(`${process.env.PWA_BASE_URL}/manifest.webmanifest`)
  ).json()
  expect(manifest).toMatchObject({
    name: 'Reliquary',
    short_name: 'Reliquary',
    display: 'standalone',
  })

  // Same check as DevTools › Application › Manifest ("Installability").
  const cdp = await page.context().newCDPSession(page)
  await expect
    .poll(async () => (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors)
    .toEqual([])
})
