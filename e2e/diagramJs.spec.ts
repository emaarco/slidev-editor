import { expect, test, type Locator, type Page } from '@playwright/test'
import { type DeckFile, readDeckFile, snapshotDeck } from './deckFiles.ts'
import { openEditorOn, openSlide, saveAndClose } from './editMode.ts'

// The diagrams of slidev-addon-diagram-js open in its own modelers.
let restore: () => Promise<void>
test.beforeEach(async () => {
  restore = await snapshotDeck()
})
test.afterEach(async () => {
  await restore()
})

/** The diagram tile `index` of the two on a slide's grid. */
function tile(slide: Locator, index: number): Locator {
  return slide.locator('.grid > *').nth(index)
}

interface Tile {
  readonly slideNo: number
  readonly index: number
  readonly label: string
}

async function openTile(page: Page, { slideNo, index, label }: Tile): Promise<Locator> {
  const slide = await openSlide(page, slideNo)
  await tile(slide, index).hover({ position: { x: 100, y: 100 } })
  await expect(page.locator('.sae-outline__label')).toHaveText(`Open in ${label}`)
  const window = await openEditorOn(page, tile(slide, index))
  await expect(window.locator('.djs-container')).toBeVisible()
  return window
}

/**
 * Deletes one shape with the modeler's own keyboard binding and returns its element id; the window then has unsaved
 * changes.
 */
async function deleteAShape(page: Page, window: Locator): Promise<string> {
  const shapes = window.locator('.djs-element.djs-shape:not(.djs-frame)')
  const before = await shapes.count()
  const shape = shapes.nth(1)
  const id = (await shape.getAttribute('data-element-id')) ?? ''
  await shape.click({ force: true })
  await page.keyboard.press('Delete')
  await expect(shapes).toHaveCount(before - 1)
  await expect(window).toContainText('unsaved changes')
  return id
}

const edited: [string, number, number, string, DeckFile][] = [
  ['DMN', 7, 0, 'DMN modeler', 'dmn'],
  ['Wardley Map', 7, 1, 'Wardley Map modeler', 'wardley'],
  ['Event Storming', 8, 1, 'Event Storming modeler', 'eventStorming'],
]

for (const [name, slideNo, index, label, file] of edited) {
  test(`${name}: opens in the diagram-js modeler, saves the change and shows it after the reload`, async ({ page }) => {
    const before = await readDeckFile(file)
    const window = await openTile(page, { slideNo, index, label })
    const deleted = await deleteAShape(page, window)
    await saveAndClose(page, window)

    const after = await readDeckFile(file)
    expect(after).not.toBe(before)
    // XML formats keep element ids in the file; the deleted element is gone from it.
    if (file === 'dmn') expect(after).not.toContain(`id="${deleted}"`)
    await expect(tile(page.locator('.slidev-page-active'), index)).toBeVisible()
  })
}

test('Team Topologies: opens in the diagram-js modeler and saves the map unchanged', async ({ page }) => {
  const window = await openTile(page, { slideNo: 8, index: 0, label: 'Team Topologies modeler' })
  await expect(window).not.toContainText('unsaved changes')
  await saveAndClose(page, window)
  expect(await readDeckFile('teamTopologies')).toContain('Checkout & Payments')
})
