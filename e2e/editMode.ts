import { expect, type Locator, type Page } from '@playwright/test'

/** Opens slide `no` with edit mode on. */
export async function openSlide(page: Page, no: number): Promise<Locator> {
  await page.goto(`/${no}`, { waitUntil: 'networkidle' })
  const slide = page.locator('.slidev-page.slidev-page-active')
  await expect(slide).toBeVisible()
  await revealNavigationBar(page)
  const toggle = page.locator('[data-slidev-addon-editor-toggle]')
  if ((await toggle.getAttribute('aria-pressed')) !== 'true') await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  // The edit layer loads on demand; it renders its root once edit mode is on.
  await expect(page.locator('.sae-root')).toBeAttached()
  return slide
}

/** Newer Slidev versions show the navigation bar only while the mouse is in the bottom left corner. */
async function revealNavigationBar(page: Page): Promise<void> {
  const viewport = page.viewportSize()
  if (!viewport) throw new Error('the page has no fixed viewport')
  await page.mouse.move(20, viewport.height - 20, { steps: 4 })
}

/** Clicks near the end of `element`, so typing appends to its text. */
export async function clickTextEnd(page: Page, element: Locator): Promise<void> {
  const box = await element.boundingBox()
  if (!box) throw new Error('element is not visible')
  await page.mouse.click(box.x + box.width - 2, box.y + box.height / 2)
}

/** Clicks the end of `element` and waits until its text is editable. */
export async function startEditing(page: Page, element: Locator): Promise<void> {
  await clickTextEnd(page, element)
  await expect(editingCopy(page)).toBeFocused()
}

/** Presses Enter and waits until the deck shows the saved text (the editable copy is gone). */
export async function commitEdit(page: Page): Promise<void> {
  await page.keyboard.press('Enter')
  await expect(page.locator('.sae-notification[data-tone="success"]').last()).toContainText('Saved to')
  await expect(page.locator('[data-slidev-addon-editor-editing]')).toHaveCount(0)
  await waitForQuietSlide(page)
}

/**
 * Waits until the slide has not changed for 500 ms. After a frontmatter change Slidev hot-updates a slide in more
 * than one step; an edit started between two steps is discarded on purpose (the slide changed under it).
 */
async function waitForQuietSlide(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const slide = document.querySelector('.slidev-page.slidev-page-active')?.parentElement ?? document.body
        let timer = setTimeout(done, 500)
        const observer = new MutationObserver(() => {
          clearTimeout(timer)
          timer = setTimeout(done, 500)
        })
        observer.observe(slide, { subtree: true, childList: true, characterData: true })
        function done(): void {
          observer.disconnect()
          resolve()
        }
      }),
  )
}

export function editingCopy(page: Page): Locator {
  return page.locator('[data-slidev-addon-editor-editing="editing"]')
}

export function lastNotification(page: Page): Locator {
  return page.locator('.sae-notification').last()
}

/** Opens the editor window for the component that contains `inside`. */
export async function openEditorOn(page: Page, inside: Locator): Promise<Locator> {
  const box = await inside.boundingBox()
  if (!box) throw new Error('component is not visible')
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  const window = page.locator('.sae-window')
  await expect(window).toBeVisible()
  await expect(window.locator('.sae-window__loading')).toHaveCount(0)
  return window
}

/** Save writes the file and closes the window; the page reloads so the slide reads the saved file. */
export async function saveAndClose(page: Page, window: Locator): Promise<void> {
  await Promise.all([page.waitForEvent('load'), window.getByRole('button', { name: 'Save' }).click()])
}
