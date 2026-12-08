import { describe, expect, it, vi } from 'vitest'
import { EDITOR_CONTRACT_VERSION, type EditCandidate, type EditorAdapter } from '../src/contract/EditorAdapter.ts'
import { EditorRegistry } from '../src/client/registry/EditorRegistry.ts'

const element = {} as Element

function candidate(componentName: string | null, props: Record<string, unknown> = {}): EditCandidate {
  return { element, componentName, props }
}

function adapter(id: string, matches: (candidate: EditCandidate) => boolean, priority?: number): EditorAdapter {
  return {
    contractVersion: EDITOR_CONTRACT_VERSION,
    id,
    label: id,
    priority,
    match: (c) => (matches(c) ? { url: `/${id}.file` } : null),
    mount: () => ({ serialize: () => '', destroy: () => {} }),
  }
}

describe('EditorRegistry', () => {
  it('claims the innermost candidate any adapter matches', () => {
    const registry = new EditorRegistry()
    registry.register(adapter('outer', (c) => c.componentName === 'Layout'))
    registry.register(adapter('inner', (c) => c.componentName === 'Diagram'))
    const [match] = registry.matchesFor([candidate(null), candidate('Diagram'), candidate('Layout')])
    expect(match?.adapter.id).toBe('inner')
  })

  it('orders adapters on the same candidate by priority, then registration order', () => {
    const registry = new EditorRegistry()
    registry.register(adapter('first', () => true))
    registry.register(adapter('second', () => true))
    registry.register(adapter('preferred', () => true, 10))
    expect(registry.matchesFor([candidate('X')]).map((m) => m.adapter.id)).toEqual(['preferred', 'first', 'second'])
  })

  it('unregisters with the returned function', () => {
    const registry = new EditorRegistry()
    const unregister = registry.register(adapter('temp', () => true))
    unregister()
    expect(registry.matchesFor([candidate('X')])).toEqual([])
    expect(registry.size).toBe(0)
  })

  it('refuses duplicate ids, invalid ids and other contract versions', () => {
    const registry = new EditorRegistry()
    registry.register(adapter('bpmn', () => true))
    expect(() => registry.register(adapter('bpmn', () => true))).toThrow(/already registered/)
    expect(() => registry.register(adapter('Not Valid', () => true))).toThrow(/Invalid editor id/)
    expect(() => registry.register({ ...adapter('future', () => true), contractVersion: 2 as never })).toThrow(
      /contract version 2/,
    )
  })

  it('treats a throwing or empty match as no match', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const registry = new EditorRegistry()
    registry.register({
      ...adapter('broken', () => true),
      match: () => {
        throw new Error('boom')
      },
    })
    registry.register({ ...adapter('empty', () => true), match: () => ({ url: '' }) })
    expect(registry.matchesFor([candidate('X')])).toEqual([])
    expect(warn).toHaveBeenCalledOnce()
    warn.mockRestore()
  })
})
