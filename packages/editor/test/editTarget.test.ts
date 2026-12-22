import { describe, expect, it } from 'vitest'
import type { EditCandidate } from '../src/contract/EditorAdapter.ts'
import { chooseTarget } from '../src/client/dom/editTarget.ts'
import type { AdapterMatch } from '../src/client/registry/EditorRegistry.ts'

const root = { parentElement: null } as HTMLElement
const layoutElement = { parentElement: root } as unknown as Element
const diagramElement = { parentElement: layoutElement } as unknown as Element
const slide = { root, no: 1 }
const title = { textContent: 'Recruitment' } as HTMLElement

function claimOf(candidate: EditCandidate): AdapterMatch {
  return { adapter: {} as AdapterMatch['adapter'], candidate, asset: { url: '/recruitment.bpmn' } }
}

const layoutClaim = claimOf({
  element: layoutElement,
  componentName: 'bpmn',
  props: { diagram: '/recruitment.bpmn', frontmatter: { title: 'Recruitment' } },
})
const diagramClaim = claimOf({
  element: diagramElement,
  componentName: 'DmnTable',
  props: { dmnFilePath: '/dinner.dmn', caption: 'Recruitment' },
})

describe('chooseTarget', () => {
  it('edits the text of a layout that shows a diagram itself', () => {
    expect(chooseTarget({ slide, text: title, match: layoutClaim })).toEqual({ kind: 'text', element: title, slide })
  })

  it('edits the text of a layout without a single root element', () => {
    const match = claimOf({ ...layoutClaim.candidate, element: root })
    expect(chooseTarget({ slide, text: title, match })?.kind).toBe('text')
  })

  it('opens the editor where such a layout shows no text', () => {
    expect(chooseTarget({ slide, text: null, match: layoutClaim })?.kind).toBe('editor')
  })

  it('opens the editor on the text a component renders from its file', () => {
    const cell = { textContent: 'Dish' } as HTMLElement
    expect(chooseTarget({ slide, text: cell, match: diagramClaim })?.kind).toBe('editor')
  })

  it('edits the text a component shows from a prop', () => {
    expect(chooseTarget({ slide, text: title, match: diagramClaim })?.kind).toBe('text')
  })

  it('edits text no editor claims, and nothing where there is no text', () => {
    expect(chooseTarget({ slide, text: title, match: undefined })?.kind).toBe('text')
    expect(chooseTarget({ slide, text: null, match: undefined })).toBeNull()
  })
})
