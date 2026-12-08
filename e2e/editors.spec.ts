import { expect, test } from '@playwright/test'
import { readDeckFile, snapshotDeck, writeDeckFile } from './deckFiles.ts'
import { openEditorOn, openSlide, saveAndClose } from './editMode.ts'

let restore: () => Promise<void>
test.beforeEach(async () => {
  restore = await snapshotDeck()
})
test.afterEach(async () => {
  await restore()
})

test('BPMN: opens the diagram of a <Bpmn> in the modeler, saves and shows it after the reload', async ({ page }) => {
  const slide = await openSlide(page, 3)
  await slide.locator('svg').first().hover()
  await expect(page.locator('.sae-outline__label')).toHaveText('Open in BPMN modeler')
  const window = await openEditorOn(page, slide.locator('svg').first())
  await expect(window).toContainText('public/recruitment.bpmn')

  // Centred in the window, not in its top-left corner.
  const diagram = (await window.locator('.djs-container .viewport').boundingBox())!
  const view = (await window.locator('.djs-container').boundingBox())!
  expect(Math.abs(diagram.x + diagram.width / 2 - (view.x + view.width / 2))).toBeLessThan(20)
  expect(Math.abs(diagram.y + diagram.height / 2 - (view.y + view.height / 2))).toBeLessThan(20)

  await window.locator('.djs-element[data-element-id="task_sendOffer"]').dblclick()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('Send contract')
  await window.locator('.djs-container').click({ position: { x: 600, y: 600 } })
  await expect(window).toContainText('unsaved changes')
  await saveAndClose(page, window)

  expect(await readDeckFile('bpmn')).toContain('name="Send contract"')
  await expect(page.locator('.slidev-page-active')).toContainText('Send contract')
})

test('BPMN: asks before overwriting a file that changed on disk', async ({ page }) => {
  const slide = await openSlide(page, 3)
  const window = await openEditorOn(page, slide.locator('svg').first())
  await window.locator('.djs-element[data-element-id="task_sendOffer"]').dblclick()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('Mine')
  await window.locator('.djs-container').click({ position: { x: 600, y: 600 } })

  await writeDeckFile('bpmn', (await readDeckFile('bpmn')).replace('name="Screen application"', 'name="Theirs"'))
  await window.getByRole('button', { name: 'Save' }).click()
  await expect(window.locator('.sae-window__conflict')).toContainText('changed on disk')
  expect(await readDeckFile('bpmn')).toContain('name="Theirs"')

  await Promise.all([
    page.waitForEvent('load'),
    window.getByRole('button', { name: 'Overwrite with my version' }).click(),
  ])
  expect(await readDeckFile('bpmn')).toContain('name="Mine"')
})

test('Excalidraw: opens the drawing of an excalidraw layout, saves the scene into the SVG', async ({ page }) => {
  const slide = await openSlide(page, 4)
  const drawing = slide.locator('svg').first()
  const shapesBefore = await drawing.locator('path').count()
  const window = await openEditorOn(page, drawing)
  await expect(window).toContainText('chapter/01-diagrams/resources/service.excalidraw.svg')
  await expect(window.locator('canvas').first()).toBeVisible()
  await expect(window).not.toContainText('unsaved changes')

  await page.mouse.click(200, 650)
  await page.keyboard.press('r')
  await page.mouse.move(250, 600)
  await page.mouse.down()
  await page.mouse.move(400, 700, { steps: 5 })
  await page.mouse.up()
  await expect(window).toContainText('unsaved changes')
  await saveAndClose(page, window)

  const svg = await readDeckFile('excalidraw')
  expect(svg).toContain('payload-type:application/vnd.excalidraw+json')
  expect(svg).toMatch(/^<\?xml version="1.0" standalone="no"\?>/)
  expect(svg).toMatch(/<rect x="0" y="0" width="[\d.]+" height="[\d.]+" fill="#F9F7F7">/)
  await expect(page.locator('.slidev-page-active svg').first().locator('path')).toHaveCount(shapesBefore + 1)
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
