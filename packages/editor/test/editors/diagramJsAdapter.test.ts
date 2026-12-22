import { describe, expect, it } from 'vitest'
import { DIAGRAM_JS_EXTENSIONS } from '../../src/editors/diagram-js/server.ts'
import { diagramFileOf } from '../../src/editors/diagram-js/diagramJsAdapter.ts'
import { DIAGRAM_JS_NOTATIONS } from '../../src/editors/diagram-js/notations.ts'

const notation = (id: string) => DIAGRAM_JS_NOTATIONS.find((entry) => entry.id === id)!
const candidate = (componentName: string | null, props: Record<string, unknown>) => ({
  element: {} as Element,
  componentName,
  props,
})

describe('diagram-js notations', () => {
  it('claim their components by the file prop', () => {
    expect(diagramFileOf(notation('diagram-js-dmn'), candidate('DmnTable', { dmnFilePath: '/dinner.dmn' }))).toBe(
      '/dinner.dmn',
    )
    expect(
      diagramFileOf(notation('diagram-js-wardley-map'), candidate('WardleyMap', { wardleyMapFilePath: '/tea.owm' })),
    ).toBe('/tea.owm')
    expect(
      diagramFileOf(
        notation('diagram-js-event-storming'),
        candidate('EventStormingModeler', { eventStormingFilePath: '/order.storm' }),
      ),
    ).toBe('/order.storm')
  })

  it('leave other components, plain elements and missing files alone', () => {
    const bpmn = notation('diagram-js-bpmn')
    expect(diagramFileOf(bpmn, candidate('Figure', { bpmnFilePath: '/x.bpmn' }))).toBeNull()
    expect(diagramFileOf(bpmn, candidate(null, { bpmnFilePath: '/x.bpmn' }))).toBeNull()
    expect(diagramFileOf(bpmn, candidate('BpmnModeler', {}))).toBeNull()
  })

  it('have unique ids and allow exactly their file types on the dev server', () => {
    expect(new Set(DIAGRAM_JS_NOTATIONS.map((entry) => entry.id)).size).toBe(DIAGRAM_JS_NOTATIONS.length)
    expect(DIAGRAM_JS_NOTATIONS.flatMap((entry) => entry.extensions).toSorted()).toEqual(
      [...DIAGRAM_JS_EXTENSIONS].toSorted(),
    )
  })
})
