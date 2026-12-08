import { expect, test } from '@playwright/test'
import { readDeckFile, snapshotDeck } from './deckFiles.ts'
import { openEditorOn, openSlide, saveAndClose } from './editMode.ts'

let restore: () => Promise<void>
test.beforeEach(async () => {
  restore = await snapshotDeck()
})
test.afterEach(async () => {
  await restore()
})

test('third-party adapter: a <TextFile> opens in the example text editor', async ({ page }) => {
  const slide = await openSlide(page, 6)
  const window = await openEditorOn(page, slide.locator('.text-file'))
  await expect(window).toContainText('Text editor')
  await window.locator('textarea').press('ControlOrMeta+End')
  await window.locator('textarea').pressSequentially('Saved from the slide.')
  await saveAndClose(page, window)
  expect(await readDeckFile('text')).toContain('Saved from the slide.')
  await expect(page.locator('.slidev-page-active .text-file')).toContainText('Saved from the slide.')
})
