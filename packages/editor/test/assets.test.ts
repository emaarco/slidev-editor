import { mkdir, mkdtemp, readFile, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { AssetMapping } from '../src/server/assets/AssetMapping.ts'
import { AssetPolicy } from '../src/server/assets/AssetPolicy.ts'
import { AssetStore } from '../src/server/assets/AssetStore.ts'
import type { AssetDocument } from '../src/shared/protocol.ts'

let root: string
let outside: string
let policy: AssetPolicy
let store: AssetStore

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'slidev-addon-editor-deck-'))
  outside = await mkdtemp(join(tmpdir(), 'slidev-addon-editor-outside-'))
  await mkdir(join(root, 'public'))
  await mkdir(join(root, 'chapter/01-intro/resources'), { recursive: true })
  await writeFile(join(root, 'public/order.bpmn'), '<definitions/>')
  await writeFile(join(root, 'public/notes.txt'), 'not editable')
  await writeFile(join(root, 'chapter/01-intro/resources/flow.excalidraw.svg'), '<svg/>')
  await writeFile(join(outside, 'secret.bpmn'), 'secret')
  await symlink(join(outside, 'secret.bpmn'), join(root, 'public/linked.bpmn'))
  const mappings = [new AssetMapping({ url: '/resources/:chapter/*', file: 'chapter/:chapter/resources/*' })]
  policy = new AssetPolicy({
    deckRoot: root,
    publicDir: join(root, 'public'),
    base: '/',
    mappings: () => mappings,
  })
  policy.allow('bpmn', ['.bpmn'])
  policy.allow('excalidraw', ['.excalidraw.svg'])
  store = new AssetStore(policy)
})

async function openDocument(url: string): Promise<AssetDocument> {
  const opened = await store.read(url)
  if (!opened.ok) throw new Error(opened.message)
  return opened
}

describe('AssetMapping', () => {
  it('maps named segments and the rest of the path', () => {
    const mapping = new AssetMapping({ url: '/resources/:chapter/*', file: 'chapter/:chapter/resources/*' })
    expect(mapping.fileFor('/resources/01-intro/img/a.svg')).toBe('chapter/01-intro/resources/img/a.svg')
    expect(mapping.fileFor('/other/a.svg')).toBeNull()
  })
})

describe('AssetPolicy', () => {
  it('resolves files in public/ and through mappings', async () => {
    expect(await policy.resolve('/order.bpmn')).toMatchObject({ deckPath: 'public/order.bpmn' })
    expect(await policy.resolve('/resources/01-intro/flow.excalidraw.svg')).toMatchObject({
      deckPath: 'chapter/01-intro/resources/flow.excalidraw.svg',
    })
  })

  it('refuses file types no editor registered', async () => {
    expect(await policy.resolve('/notes.txt')).toHaveProperty('refused')
  })

  it('refuses traversal, absolute and protocol-relative URLs', async () => {
    for (const url of [
      '/../secret.bpmn',
      '/%2e%2e/secret.bpmn',
      'https://evil.example/order.bpmn',
      '//evil.example/order.bpmn',
      'order.bpmn',
    ]) {
      expect(await policy.resolve(url), url).toHaveProperty('refused')
    }
  })

  it('refuses a symlink that leads out of the deck', async () => {
    expect(await policy.resolve('/linked.bpmn')).toHaveProperty('refused')
  })

  it('refuses files that do not exist (editors never create files)', async () => {
    expect(await policy.resolve('/missing.bpmn')).toHaveProperty('refused')
  })
})

describe('AssetStore', () => {
  it('saves when the file is still the version the editor opened', async () => {
    const opened = await openDocument('/order.bpmn')
    const saved = await store.write({ url: '/order.bpmn', content: '<definitions id="new"/>', baseHash: opened.hash })
    expect(saved).toMatchObject({ ok: true, file: 'public/order.bpmn' })
    expect(await readFile(join(root, 'public/order.bpmn'), 'utf8')).toBe('<definitions id="new"/>')
  })

  it('refuses to overwrite a file that changed on disk, unless forced', async () => {
    const opened = await openDocument('/order.bpmn')
    await writeFile(join(root, 'public/order.bpmn'), '<definitions id="external"/>')
    const conflict = await store.write({ url: '/order.bpmn', content: 'mine', baseHash: opened.hash })
    expect(conflict).toMatchObject({ ok: false, reason: 'conflict' })
    expect(await readFile(join(root, 'public/order.bpmn'), 'utf8')).toBe('<definitions id="external"/>')
    expect(
      await store.write({ url: '/order.bpmn', content: 'mine', baseHash: opened.hash, force: true }),
    ).toMatchObject({ ok: true })
  })
})
