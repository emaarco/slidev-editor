import { shallowReactive } from 'vue'
import {
  EDITOR_CONTRACT_VERSION,
  type EditableAsset,
  type EditCandidate,
  type EditorAdapter,
} from '../../contract/EditorAdapter.ts'

export interface AdapterMatch {
  readonly adapter: EditorAdapter
  readonly candidate: EditCandidate
  readonly asset: EditableAsset
}

/**
 * The adapters registered in this browser session and the rules for choosing among them: innermost candidate
 * first, then highest priority, then registration order.
 */
export class EditorRegistry {
  private readonly adapters = shallowReactive<EditorAdapter[]>([])

  register(adapter: EditorAdapter): () => void {
    EditorRegistry.validate(adapter)
    if (this.adapters.some((registered) => registered.id === adapter.id)) {
      throw new Error(`[slidev-addon-editor] An editor with id "${adapter.id}" is already registered.`)
    }
    this.adapters.push(adapter)
    return () => {
      const index = this.adapters.indexOf(adapter)
      if (index !== -1) this.adapters.splice(index, 1)
    }
  }

  get size(): number {
    return this.adapters.length
  }

  /** All adapters that claim the innermost claimed candidate, best first. Empty when none claims any. */
  matchesFor(candidates: readonly EditCandidate[]): AdapterMatch[] {
    const ranked = this.adapters
      .map((adapter, order) => ({ adapter, order }))
      .toSorted((a, b) => (b.adapter.priority ?? 0) - (a.adapter.priority ?? 0) || a.order - b.order)
    for (const candidate of candidates) {
      const matches = ranked.flatMap(({ adapter }) => {
        const asset = EditorRegistry.safeMatch(adapter, candidate)
        return asset ? [{ adapter, candidate, asset }] : []
      })
      if (matches.length > 0) return matches
    }
    return []
  }

  private static safeMatch(adapter: EditorAdapter, candidate: EditCandidate): EditableAsset | null {
    try {
      const asset = adapter.match(candidate)
      return asset && typeof asset.url === 'string' && asset.url !== '' ? asset : null
    } catch (error) {
      console.warn(`[slidev-addon-editor] Editor "${adapter.id}" failed to match a component:`, error)
      return null
    }
  }

  private static validate(adapter: EditorAdapter): void {
    const contractVersion: number = adapter.contractVersion
    if (contractVersion !== EDITOR_CONTRACT_VERSION) {
      throw new Error(
        `[slidev-addon-editor] Editor "${adapter.id}" was written for contract version ${String(contractVersion)}; this host speaks ${EDITOR_CONTRACT_VERSION}.`,
      )
    }
    if (!/^[a-z0-9][a-z0-9-]*$/.test(adapter.id)) {
      throw new Error(
        `[slidev-addon-editor] Invalid editor id "${adapter.id}" (use lowercase letters, digits and dashes).`,
      )
    }
    if (typeof adapter.match !== 'function' || typeof adapter.mount !== 'function') {
      throw new Error(`[slidev-addon-editor] Editor "${adapter.id}" must implement match() and mount().`)
    }
  }
}
