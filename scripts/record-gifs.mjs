// Records the README's GIFs from the demo deck: start it first (`npm run dev`, or set DECK_URL), then run
// `npm run record:gifs`. Each scene edits the deck's real files; they are restored afterwards.
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from '@playwright/test'

const DECK_URL = process.env.DECK_URL ?? 'http://localhost:3030'
const ROOT = new URL('..', import.meta.url).pathname
const OUT = join(ROOT, 'docs/images')
const DECK_FILES = [
  'examples/demo/slides.md',
  'examples/demo/public/recruitment.bpmn',
  'examples/demo/chapter/01-diagrams/resources/service.excalidraw.svg',
].map((file) => join(ROOT, file))
const SIZE = { width: 1280, height: 720 }

// A visible pointer: Playwright's video does not show the mouse.
const CURSOR = `
  addEventListener('DOMContentLoaded', () => {
    const dot = document.createElement('div')
    dot.style.cssText = 'position:fixed;z-index:2147483647;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;' +
      'background:rgba(37,99,235,.35);border:2px solid #2563eb;pointer-events:none;transition:transform .12s;left:-50px;top:-50px'
    document.body.append(dot)
    addEventListener('mousemove', (e) => { dot.style.left = e.clientX + 'px'; dot.style.top = e.clientY + 'px' }, true)
    addEventListener('mousedown', () => { dot.style.transform = 'scale(.6)' }, true)
    addEventListener('mouseup', () => { dot.style.transform = 'scale(1)' }, true)
  })`

const scenes = { 'edit-text': editText, 'edit-diagrams': editDiagrams }

const originals = await Promise.all(DECK_FILES.map((file) => readFile(file, 'utf8')))
const browser = await chromium.launch()
try {
  for (const [name, scene] of Object.entries(scenes)) {
    await record(name, scene)
    await restoreDeck()
  }
} finally {
  await browser.close()
  await restoreDeck()
}

async function restoreDeck() {
  await Promise.all(DECK_FILES.map((file, index) => writeFile(file, originals[index])))
  await pause(2500)
}

async function record(name, scene) {
  const videoDir = await mkdtemp(join(tmpdir(), 'slidev-addon-editor-video-'))
  const context = await browser.newContext({ viewport: SIZE, recordVideo: { dir: videoDir, size: SIZE } })
  await context.addInitScript(CURSOR)
  const page = await context.newPage()
  const startedAt = Date.now()
  const trimFrom = await scene(page)
  const offset = (trimFrom - startedAt) / 1000
  await context.close()
  const [video] = await readdir(videoDir)
  await mkdir(OUT, { recursive: true })
  const palette =
    'fps=12,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle'
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-ss',
    String(offset),
    '-i',
    join(videoDir, video),
    '-vf',
    palette,
    join(OUT, `${name}.gif`),
  ])
  await rm(videoDir, { recursive: true })
  console.log(`docs/images/${name}.gif`)
}

/** Opens slide `no`, waits until it is settled and returns the moment the recording should start. */
async function openSlide(page, no) {
  await page.goto(`${DECK_URL}/${no}`, { waitUntil: 'networkidle' })
  await page.locator('.slidev-page.slidev-page-active').waitFor()
  await pause(800)
  return Date.now()
}

async function turnOnEditMode(page) {
  await page.mouse.move(640, 600, { steps: 10 })
  await page.mouse.move(60, 700, { steps: 20 })
  const toggle = page.locator('[data-slidev-addon-editor-toggle]')
  await toggle.waitFor()
  const box = await toggle.boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 15 })
  await pause(400)
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await page.locator('.sae-root').waitFor({ state: 'attached' })
  await pause(500)
}

async function glideTo(page, locator, { atEnd = false } = {}) {
  const box = await locator.boundingBox()
  const x = atEnd ? box.x + box.width - 3 : box.x + box.width / 2
  await page.mouse.move(x, box.y + box.height / 2, { steps: 25 })
  return { x, y: box.y + box.height / 2 }
}

async function editText(page) {
  const start = await openSlide(page, 2)
  await turnOnEditMode(page)
  const slide = page.locator('.slidev-page.slidev-page-active')

  await glideTo(page, slide.locator('h2', { hasText: 'Text you can click' }))
  await pause(900)
  const end = await glideTo(page, slide.locator('p strong', { hasText: 'bold' }), { atEnd: true })
  await pause(700)
  await page.mouse.click(end.x, end.y)
  await page.locator('[data-slidev-addon-editor-editing="editing"]').waitFor()
  await pause(500)
  await page.keyboard.type('est', { delay: 180 })
  await pause(500)
  await page.keyboard.press('Enter')
  await page.locator('.sae-notification[data-tone="success"]').waitFor()
  await pause(1800)

  const title = await glideTo(page, slide.getByText('A component prop', { exact: true }), { atEnd: true })
  await pause(600)
  await page.mouse.click(title.x, title.y)
  await page.locator('[data-slidev-addon-editor-editing="editing"]').waitFor()
  await page.keyboard.type(' in a Card', { delay: 140 })
  await page.keyboard.press('Enter')
  await page.locator('.sae-notification[data-tone="success"]').last().waitFor()
  await pause(2500)
  return start
}

async function editDiagrams(page) {
  const start = await openSlide(page, 3)
  await turnOnEditMode(page)
  let slide = page.locator('.slidev-page.slidev-page-active')

  const diagram = await glideTo(page, slide.locator('svg').first())
  await pause(900)
  await page.mouse.click(diagram.x, diagram.y)
  const window = page.locator('.sae-window')
  await window.locator('.djs-element').first().waitFor()
  await pause(800)
  const task = await glideTo(page, window.locator('.djs-element[data-element-id="task_sendOffer"]'))
  await page.mouse.dblclick(task.x, task.y)
  await pause(300)
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('Send contract', { delay: 110 })
  await page.mouse.move(700, 600, { steps: 15 })
  await page.mouse.click(700, 600)
  await pause(600)
  await Promise.all([page.waitForEvent('load'), clickButton(page, window.getByRole('button', { name: 'Save' }))])
  await page.locator('.slidev-page.slidev-page-active').waitFor()
  await pause(2200)

  // The same with a drawing: the next slide shows an .excalidraw.svg through the Miragon `excalidraw` layout.
  await page.keyboard.press('ArrowRight')
  await pause(1200)
  slide = page.locator('.slidev-page.slidev-page-active')
  const drawing = await glideTo(page, slide.locator('svg').first())
  await pause(700)
  await page.mouse.click(drawing.x, drawing.y)
  await window.locator('canvas').first().waitFor()
  await pause(1000)
  // Focus the canvas, pick the rectangle tool and draw.
  await page.mouse.move(300, 560, { steps: 15 })
  await page.mouse.click(300, 560)
  await page.keyboard.press('r')
  await page.mouse.move(760, 520, { steps: 10 })
  await page.mouse.down()
  await page.mouse.move(900, 600, { steps: 15 })
  await page.mouse.up()
  await pause(600)
  await Promise.all([page.waitForEvent('load'), clickButton(page, window.getByRole('button', { name: 'Save' }))])
  await page.locator('.slidev-page.slidev-page-active').waitFor()
  await pause(2200)
  return start
}

async function clickButton(page, button) {
  const box = await button.boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 15 })
  await pause(250)
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
}

function pause(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
