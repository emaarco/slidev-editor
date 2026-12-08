import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import type { AssetReadResponse, AssetWriteRequest, AssetWriteResponse } from '../../shared/protocol.ts'
import type { AssetPolicy } from './AssetPolicy.ts'

const MAX_ASSET_BYTES = 10 * 1024 * 1024

/**
 * Reads and writes the files behind editable assets. A write names the version it was based on (a hash); if the
 * file changed since, it is refused with the current hash unless the person chose to overwrite.
 */
export class AssetStore {
  private queue: Promise<unknown> = Promise.resolve()

  constructor(private readonly policy: AssetPolicy) {}

  async read(url: string): Promise<AssetReadResponse> {
    const resolved = await this.policy.resolve(url)
    if ('refused' in resolved) return { ok: false, reason: 'forbidden', message: resolved.refused }
    const content = await readFile(resolved.file, 'utf8')
    return { ok: true, url, file: resolved.deckPath, content, hash: AssetStore.hash(content) }
  }

  write(request: AssetWriteRequest): Promise<AssetWriteResponse> {
    const result = this.queue.then(() => this.writeNow(request))
    this.queue = result.catch(() => undefined)
    return result
  }

  private async writeNow(request: AssetWriteRequest): Promise<AssetWriteResponse> {
    if (Buffer.byteLength(request.content, 'utf8') > MAX_ASSET_BYTES) {
      return { ok: false, reason: 'invalid-request', message: 'The file is larger than 10 MB.' }
    }
    const resolved = await this.policy.resolve(request.url)
    if ('refused' in resolved) return { ok: false, reason: 'forbidden', message: resolved.refused }

    const currentHash = AssetStore.hash(await readFile(resolved.file, 'utf8'))
    if (currentHash !== request.baseHash && !request.force) {
      return {
        ok: false,
        reason: 'conflict',
        message: `${resolved.deckPath} changed on disk since the editor opened it.`,
        currentHash,
      }
    }
    await writeFile(resolved.file, request.content, 'utf8')
    return { ok: true, file: resolved.deckPath, hash: AssetStore.hash(request.content) }
  }

  static hash(content: string): string {
    return createHash('sha256').update(content, 'utf8').digest('hex')
  }
}
