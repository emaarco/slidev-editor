import { realpath, stat } from 'node:fs/promises'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'
import type { AssetMapping } from './AssetMapping.ts'

/** Where a deck's files lie and how they are served. */
export interface DeckFolders {
  readonly deckRoot: string
  readonly publicDir: string | null
  readonly base: string
  readonly mappings: () => readonly AssetMapping[]
}

/** A file an editor may touch, and its path in the deck. */
interface DeckFile {
  readonly file: string
  readonly deckPath: string
}

interface FileCandidate {
  readonly root: string
  readonly file: string
}

/**
 * Decides which files an editor may read and write: only existing files with an extension an installed editor
 * registered, inside the deck (its public folder or a configured mapping), never in node_modules, never through a
 * symlink that leaves the deck.
 */
export class AssetPolicy {
  private readonly extensions = new Map<string, Set<string>>()

  constructor(private readonly folders: DeckFolders) {}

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
  async resolve(url: string): Promise<DeckFile | { refused: string }> {
    const path = this.toPath(url)
    if (path === null) return { refused: 'The URL is not a plain path of this deck.' }
    if (![...this.extensions.keys()].some((extension) => path.toLowerCase().endsWith(extension))) {
      return {
        refused: `No installed editor handles this file type. Allowed: ${this.allowedExtensions().join(', ') || 'none'}.`,
      }
    }

    for (const candidate of this.candidatesFor(path)) {
      const found = await this.existingFile(candidate)
      if (found) return found
    }
    return { refused: 'The file was not found inside the deck, or it lies outside the folders editors may write.' }
  }

  /** Where the file served at `path` may lie: the deck's mappings first, then its public folder. */
  private candidatesFor(path: string): FileCandidate[] {
    const { deckRoot, publicDir } = this.folders
    const mapped = this.folders.mappings().flatMap((mapping) => {
      const file = mapping.fileFor(path)
      return file === null ? [] : [{ root: deckRoot, file: resolve(deckRoot, file) }]
    })
    return publicDir ? [...mapped, { root: publicDir, file: join(publicDir, path) }] : mapped
  }

  /** The candidate behind its symlinks, or null unless it is a file inside the deck and outside node_modules. */
  private async existingFile({ root, file }: FileCandidate): Promise<DeckFile | null> {
    const { deckRoot } = this.folders
    if (!AssetPolicy.isInside(root, file) || !AssetPolicy.isInside(deckRoot, file)) return null
    if (file.split(/[\\/]/).includes('node_modules')) return null
    const real = await realpath(file).catch(() => null)
    const realRoot = await realpath(deckRoot)
    if (!real || !AssetPolicy.isInside(realRoot, real)) return null
    if (!(await stat(real)).isFile()) return null
    return { file: real, deckPath: relative(realRoot, real).split(sep).join('/') }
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
    const { base } = this.folders
    if (path.startsWith(base)) path = `/${path.slice(base.length)}`
    if (path.includes('\0') || path.includes('\\') || path.split('/').includes('..')) return null
    return path
  }

  private static isInside(root: string, file: string): boolean {
    const path = relative(root, file)
    return path !== '' && !path.startsWith('..') && !isAbsolute(path)
  }
}
