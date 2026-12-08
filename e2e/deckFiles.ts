import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const DECK = join(import.meta.dirname, '../examples/demo')

/** The demo deck's files the tests change; each test restores them so the next one starts from the same deck. */
export const deckFiles = {
  slides: join(DECK, 'slides.md'),
  chapter: join(DECK, 'chapter/01-diagrams/01-diagrams.md'),
  bpmn: join(DECK, 'public/recruitment.bpmn'),
  excalidraw: join(DECK, 'chapter/01-diagrams/resources/service.excalidraw.svg'),
  text: join(DECK, 'public/hello.txt'),
  dmn: join(DECK, 'public/dinner.dmn'),
  wardley: join(DECK, 'public/tea-shop.owm'),
  teamTopologies: join(DECK, 'public/online-shop.tt'),
  eventStorming: join(DECK, 'public/order-checkout.storm'),
} as const

export type DeckFile = keyof typeof deckFiles

/** Remembers the deck files; the returned function writes back any that changed and waits for the deck to reload. */
export async function snapshotDeck(): Promise<() => Promise<void>> {
  const originals = await Promise.all(
    Object.values(deckFiles).map(async (file) => [file, await readFile(file, 'utf8')] as const),
  )
  return async () => {
    let restored = 0
    for (const [file, content] of originals) {
      if ((await readFile(file, 'utf8')) === content) continue
      await writeFile(file, content)
      restored++
    }
    // Let the dev server pick up the restored files before the next test loads the deck.
    if (restored > 0) await new Promise((resolve) => setTimeout(resolve, 3000))
  }
}

export function readDeckFile(name: DeckFile): Promise<string> {
  return readFile(deckFiles[name], 'utf8')
}

export function writeDeckFile(name: DeckFile, content: string): Promise<void> {
  return writeFile(deckFiles[name], content)
}
