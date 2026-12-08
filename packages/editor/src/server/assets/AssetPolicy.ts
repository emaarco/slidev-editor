import { realpath, stat } from 'node:fs/promises'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'
import { AssetMapping } from './AssetMapping.ts'

/**
 * Decides which files an editor may read and write: only existing files with an extension an installed editor
 * registered, inside the deck (its public folder or a configured mapping), never in node_modules, never through a
 * symlink that leaves the deck.
 */
export class AssetPolicy {
  private readonly extensions = new Map<string, Set<string>>()

  constructor(
    private readonly deckRoot: string,
    private readonly publicDir: string | null,
    private readonly base: string,
    private readonly mappings: () => readonly AssetMapping[],
  ) {}

  /** Called by editor addons (through the plugin API) for the file types their editor handles. */
  allow(owner: string, extensions: readonly string[]): void {
    for (const extension of extensions) {
      const normalized = extension.toLowerCase()
      if (!/^\.[a-z0-9.]+$/.test(normalized))
        throw new Error(`[slidev-addon-editor] ${owner} registered an invalid extension: ${extension}`)
      const owners = this.extensions.get(normalized) ?? new Set<string>()
      owners.add(owner)
      this.extensions.set(normalized, owners)
    }
  }

  allowedExtensions(): string[] {
    return [...this.extensions.keys()]
  }

  /** The absolute file behind `url` and its path in the deck, or a reason why it may not be edited. */
  async resolve(url: string): Promise<{ file: string; deckPath: string } | { refused: string }> {
    const path = this.toPath(url)
    if (path === null) return { refused: 'The URL is not a plain path of this deck.' }
    if (![...this.extensions.keys()].some((extension) => path.toLowerCase().endsWith(extension))) {
      return {
        refused: `No installed editor handles this file type. Allowed: ${this.allowedExtensions().join(', ') || 'none'}.`,
      }
    }

    const candidates: { root: string; file: string }[] = []
    for (const mapping of this.mappings()) {
      const file = mapping.fileFor(path)
      if (file !== null) candidates.push({ root: this.deckRoot, file: resolve(this.deckRoot, file) })
    }
    if (this.publicDir) candidates.push({ root: this.publicDir, file: join(this.publicDir, path) })

    for (const { root, file } of candidates) {
      if (!AssetPolicy.isInside(root, file) || !AssetPolicy.isInside(this.deckRoot, file)) continue
      if (file.split(/[\\/]/).includes('node_modules')) continue
      const real = await realpath(file).catch(() => null)
      const realRoot = await realpath(this.deckRoot)
      if (!real || !AssetPolicy.isInside(realRoot, real)) continue
      if ((await stat(real)).isFile()) return { file: real, deckPath: relative(realRoot, real).split(sep).join('/') }
    }
    return { refused: 'The file was not found inside the deck, or it lies outside the folders editors may write.' }
  }

  /** The URL as a path relative to the deck's base (`/a/b.bpmn`), or null for anything else. */
  private toPath(url: string): string | null {
    let path: string
    try {
      path = decodeURIComponent(new URL(url, 'http://deck').pathname)
    } catch {
      return null
    }
    if (!url.startsWith('/') || url.startsWith('//')) return null
    if (path.startsWith(this.base)) path = `/${path.slice(this.base.length)}`
    if (path.includes('\0') || path.includes('\\') || path.split('/').includes('..')) return null
    return path
  }

  private static isInside(root: string, file: string): boolean {
    const path = relative(root, file)
    return path !== '' && !path.startsWith('..') && !isAbsolute(path)
  }
}
