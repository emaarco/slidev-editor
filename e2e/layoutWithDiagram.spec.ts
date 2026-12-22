import { expect, test } from '@playwright/test'
import { readDeckFile, snapshotDeck } from './deckFiles.ts'
import { commitEdit, openEditorOn, openSlide, startEditing } from './editMode.ts'

// The layout itself names a .bpmn file, so an editor claims everything on the slide that nothing else claims.
const SLIDE = 9

let restore: () => Promise<void>
test.beforeEach(async () => {
  restore = await snapshotDeck()
})
test.afterEach(async () => {
  await restore()
})

test('edits the title and the caption of a layout that shows a diagram', async ({ page }) => {
  const slide = await openSlide(page, SLIDE)
  await startEditing(page, slide.getByRole('heading', { name: 'A layout that shows a diagram' }))
  await page.keyboard.type('!')
  await commitEdit(page)
  await startEditing(page, slide.locator('.bpmn-caption p'))
  await page.keyboard.type('!')
  await commitEdit(page)

  const slides = await readDeckFile('slides')
  expect(slides).toContain('title: A layout that shows a diagram!\n')
  expect(slides).toContain('or this caption to change the text.!\n')
})

test('opens the diagram of a layout in the BPMN modeler', async ({ page }) => {
  const slide = await openSlide(page, SLIDE)
  const window = await openEditorOn(page, slide.locator('.bpmn-canvas svg').first())
  await expect(window.locator('.djs-palette')).toBeVisible()
})
