import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { load } from '@slidev/parser/fs'
import { beforeEach, describe, expect, it } from 'vitest'
import type { SlidevDeck } from '../src/server/SlidevDeck.ts'
import { DeckSources } from '../src/server/text/DeckSources.ts'
import { TextEditService } from '../src/server/text/TextEditService.ts'

const ENTRY = `---
title: Deck
---

# Welcome **everyone**

Same text

---
layout: center
title: Second slide
---

<Card title="A card title">

Same text

</Card>

---
src: ./chapter.md
title: Imported title
---
`

const CHAPTER = `# Chapter heading

- a point
- a point
`

let root: string
let deck: { userRoot: string; data: SlidevDeck['data'] }

async function reload(): Promise<void> {
  const data = await load({ userRoot: root, roots: [root] }, join(root, 'slides.md'))
  deck.data = data as unknown as SlidevDeck['data']
}

function service(): TextEditService {
  return new TextEditService(new DeckSources(deck, 0), root)
}

function target(slideNo: number, text: string, occurrence = 0, occurrenceCount = 1) {
  return { slideNo, text, occurrence, occurrenceCount }
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'slidev-addon-editor-'))
  await writeFile(join(root, 'slides.md'), ENTRY)
  await writeFile(join(root, 'chapter.md'), CHAPTER)
  deck = { userRoot: root, data: undefined as unknown as SlidevDeck['data'] }
  await reload()
})

describe('TextEditService', () => {
  it('resolves a heading to its file and line', async () => {
    expect(await service().resolve(target(1, 'Welcome everyone'))).toEqual({
      ok: true,
      location: { file: 'slides.md', line: 5, kind: 'Markdown heading' },
    })
  })

  it('writes an edit and keeps the rest of the file byte for byte', async () => {
    const result = await service().commit({ ...target(1, 'Welcome everyone'), newText: 'Welcome all of you' })
    expect(result.ok).toBe(true)
    expect(await readFile(join(root, 'slides.md'), 'utf8')).toBe(
      ENTRY.replace('# Welcome **everyone**', '# Welcome **all of you**'),
    )
  })

  it('edits a component prop and the frontmatter title of a slide', async () => {
    await service().commit({ ...target(2, 'A card title'), newText: 'Another card' })
    await reload()
    await service().commit({ ...target(2, 'Second slide'), newText: 'Second: slide' })
    const file = await readFile(join(root, 'slides.md'), 'utf8')
    expect(file).toContain('<Card title="Another card">')
    expect(file).toContain('title: "Second: slide"')
  })

  it('writes into the imported file for an imported slide, and into the importer for its overridden title', async () => {
    await service().commit({ ...target(3, 'Chapter heading'), newText: 'Chapter title' })
    expect(await readFile(join(root, 'chapter.md'), 'utf8')).toContain('# Chapter title')
    await reload()
    await service().commit({ ...target(3, 'Imported title'), newText: 'Renamed import' })
    expect(await readFile(join(root, 'slides.md'), 'utf8')).toContain('title: Renamed import')
  })

  it('uses the position among identical texts only when the counts agree', async () => {
    const ambiguous = await service().resolve(target(3, 'a point', 1, 3))
    expect(ambiguous).toMatchObject({ ok: false, reason: 'ambiguous' })
    await service().commit({ ...target(3, 'a point', 1, 2), newText: 'second point' })
    expect(await readFile(join(root, 'chapter.md'), 'utf8')).toContain('- a point\n- second point\n')
  })

  it('only looks at the slide that is shown', async () => {
    const result = await service().commit({ ...target(1, 'Same text'), newText: 'Changed' })
    expect(result.ok).toBe(true)
    expect(await readFile(join(root, 'slides.md'), 'utf8')).toContain('<Card title="A card title">\n\nSame text')
  })

  it('refuses text that is not in the slide source and offers the file as fallback', async () => {
    const result = await service().resolve(target(1, 'Footer from a layout'))
    expect(result).toMatchObject({
      ok: false,
      reason: 'not-found',
      fallback: { absoluteFile: join(root, 'slides.md') },
    })
  })

  it('refuses a commit whose original text is gone from the source', async () => {
    await writeFile(join(root, 'slides.md'), ENTRY.replace('Welcome **everyone**', 'Hello'))
    await reload()
    const result = await service().commit({ ...target(1, 'Welcome everyone'), newText: 'Hi' })
    expect(result).toMatchObject({
      ok: false,
      reason: 'conflict',
      message: expect.stringContaining('Nothing was saved'),
    })
  })

  it('refuses an edit while the file on disk differs from what the deck rendered', async () => {
    await writeFile(join(root, 'slides.md'), ENTRY.replace('Same text', 'Edited elsewhere'))
    const result = await service().commit({ ...target(1, 'Welcome everyone'), newText: 'Hi' })
    expect(result).toMatchObject({ ok: false, reason: 'conflict' })
    expect(await readFile(join(root, 'slides.md'), 'utf8')).toContain('Edited elsewhere')
  })

  it('refuses empty text and Vue interpolation without touching the file', async () => {
    expect(await service().commit({ ...target(1, 'Welcome everyone'), newText: '  ' })).toMatchObject({
      ok: false,
      reason: 'unsafe',
    })
    expect(await service().commit({ ...target(1, 'Welcome everyone'), newText: '{{ 1 }}' })).toMatchObject({
      ok: false,
      reason: 'unsafe',
    })
    expect(await readFile(join(root, 'slides.md'), 'utf8')).toBe(ENTRY)
  })

  it('refuses a slide number that does not exist', async () => {
    expect(await service().resolve(target(99, 'x'))).toMatchObject({ ok: false, reason: 'invalid-request' })
  })
})
