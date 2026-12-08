import { expect, test } from '@playwright/test'
import { readDeckFile, snapshotDeck, writeDeckFile } from './deckFiles.ts'
import { clickTextEnd, commitEdit, editingCopy, lastNotification, openSlide, startEditing } from './editMode.ts'

let restore: () => Promise<void>
test.beforeEach(async () => {
  restore = await snapshotDeck()
})
test.afterEach(async () => {
  await restore()
})

test('edits formatted Markdown in place, saves it and keeps it after a reload', async ({ page }) => {
  const slide = await openSlide(page, 2)
  await startEditing(page, slide.locator('p strong', { hasText: 'bold' }))
  await page.keyboard.type('er')
  await page.keyboard.press('Enter')

  await expect(lastNotification(page)).toContainText('Saved to slides.md:')
  expect(await readDeckFile('slides')).toContain(
    'A paragraph with **bolder**, *italic*, `code` and a [link](https://sli.dev).',
  )
  await page.reload()
  await expect(page.locator('.slidev-page-active p strong', { hasText: 'bolder' })).toBeVisible()
})

test('edits text a layout renders from frontmatter and a component prop', async ({ page }) => {
  const slide = await openSlide(page, 2)
  await startEditing(page, slide.locator('h2', { hasText: 'Text you can click' }))
  await page.keyboard.type(': yes')
  await commitEdit(page)
  await expect(lastNotification(page)).toContainText('frontmatter `title`')

  await startEditing(page, slide.getByText('A component prop', { exact: true }))
  await page.keyboard.type(' "quoted"')
  await page.keyboard.press('Enter')
  await expect(lastNotification(page)).toContainText('attribute `title`')

  const source = await readDeckFile('slides')
  expect(source).toContain('title: "Text you can click: yes"')
  expect(source).toContain('<Card title="A component prop &quot;quoted&quot;">')
  await page.reload()
  await expect(page.locator('.slidev-page-active h2', { hasText: 'Text you can click: yes' })).toBeVisible()
})

test('edits a nested list item without touching its parent', async ({ page }) => {
  const slide = await openSlide(page, 2)
  await startEditing(page, slide.getByText('A nested point', { exact: true }))
  await page.keyboard.type(' too')
  await page.keyboard.press('Enter')
  await expect(lastNotification(page)).toContainText('Markdown list item')
  expect(await readDeckFile('slides')).toContain('- Second point with **emphasis**\n  - A nested point too\n')
})

test('edits text of an imported slide in the imported file', async ({ page }) => {
  const slide = await openSlide(page, 3)
  await startEditing(page, slide.locator('p', { hasText: 'Click the BPMN diagram' }))
  await page.keyboard.type(' Done.')
  await page.keyboard.press('Enter')
  await expect(lastNotification(page)).toContainText('chapter/01-diagrams/01-diagrams.md')
  expect(await readDeckFile('chapter')).toContain('change it and click **Save**. Done.')
})

test('Escape cancels without writing anything', async ({ page }) => {
  const before = await readDeckFile('slides')
  const slide = await openSlide(page, 2)
  await startEditing(page, slide.getByText('First point', { exact: true }))
  await page.keyboard.type(' discarded')
  await page.keyboard.press('Escape')
  await expect(editingCopy(page)).toHaveCount(0)
  await expect(slide.getByText('First point', { exact: true })).toBeVisible()
  expect(await readDeckFile('slides')).toBe(before)
})

test('refuses text the slide source does not contain and offers the source instead', async ({ page }) => {
  const before = await readDeckFile('slides')
  const slide = await openSlide(page, 6)
  await clickTextEnd(page, slide.locator('p', { hasText: 'This is slide 6' }))
  await expect(lastNotification(page)).toContainText('not written in the slide itself')
  await expect(lastNotification(page).getByRole('button', { name: 'Open in IDE' })).toBeVisible()
  await expect(editingCopy(page)).toHaveCount(0)
  expect(await readDeckFile('slides')).toBe(before)
})

test('discards the edit when the source changes on disk while typing', async ({ page }) => {
  const slide = await openSlide(page, 2)
  await startEditing(page, slide.getByText('First point', { exact: true }))
  await page.keyboard.type(' mine')
  await writeDeckFile('slides', (await readDeckFile('slides')).replace('- First point', '- First point (theirs)'))
  // Depending on timing the browser notices the re-render first, or the server refuses the outdated edit.
  await expect(lastNotification(page)).toContainText(/changed in its source|Nothing was saved/)
  await expect(slide.getByText('First point (theirs)', { exact: true })).toBeVisible()
  expect(await readDeckFile('slides')).not.toContain('mine')
})

test('never offers code blocks for text editing', async ({ page }) => {
  const slide = await openSlide(page, 6)
  await slide.locator('pre').first().hover()
  await expect(page.locator('.sae-outline')).toHaveCount(0)
})

test('edits the caption of a component whose drawing opens in an editor', async ({ page }) => {
  const slide = await openSlide(page, 5)
  const caption = slide.getByText('A figure that shows an .excalidraw.svg', { exact: true })
  await caption.hover()
  await expect(page.locator('.sae-outline__label')).toHaveText('Edit text')
  await slide.locator('svg').first().hover()
  await expect(page.locator('.sae-outline__label')).toHaveText('Open in Excalidraw')

  await startEditing(page, caption)
  await page.keyboard.type(' file')
  await page.keyboard.press('Enter')
  await expect(lastNotification(page)).toContainText('attribute `caption`')
  expect(await readDeckFile('chapter')).toContain('caption="A figure that shows an .excalidraw.svg file"')
})
