import type { EditCandidate } from '../../contract/EditorAdapter.ts'

/** The parts of Vue's internal component instance this module reads (present in development builds). */
interface VueInstanceLike {
  readonly type: { readonly __name?: string; readonly name?: string }
  readonly props: Record<string, unknown>
  readonly vnode: { readonly el: Node | null }
  readonly parent: VueInstanceLike | null
}

/**
 * The candidates an editor adapter may claim at a point on the slide: the clicked element and its ancestors, then
 * the Vue component instances that rendered it, innermost first, up to the slide's own layout.
 */
export function editCandidatesAt(target: Element, slideRoot: HTMLElement): EditCandidate[] {
  return [...elementCandidates(target, slideRoot), ...componentCandidates(target, slideRoot)]
}

function elementCandidates(target: Element, slideRoot: HTMLElement): EditCandidate[] {
  const candidates: EditCandidate[] = []
  for (let element: Element | null = target; element && slideRoot.contains(element); element = element.parentElement) {
    candidates.push({ element, componentName: null, props: attributesOf(element) })
  }
  return candidates
}

function componentCandidates(target: Element, slideRoot: HTMLElement): EditCandidate[] {
  const candidates: EditCandidate[] = []
  const seen = new Set<VueInstanceLike>()
  for (let instance = ownerOf(target); instance && !seen.has(instance); instance = instance.parent) {
    seen.add(instance)
    const root = instance.vnode.el
    if (!(root instanceof Node) || !slideRoot.contains(root)) break
    candidates.push({
      element: root instanceof Element ? root : (root.parentElement ?? slideRoot),
      componentName: instance.type.__name ?? instance.type.name ?? null,
      props: instance.props,
    })
  }
  return candidates
}

/** The component instance that rendered `element`; Vue records it on elements in development builds. */
function ownerOf(element: Element): VueInstanceLike | null {
  for (let current: Element | null = element; current; current = current.parentElement) {
    const owner = (current as Element & { __vueParentComponent?: VueInstanceLike }).__vueParentComponent
    if (owner) return owner
  }
  return null
}

function attributesOf(element: Element): Record<string, string> {
  return Object.fromEntries([...element.attributes].map((attribute) => [attribute.name, attribute.value]))
}
