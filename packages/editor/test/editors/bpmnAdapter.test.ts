import { describe, expect, it } from 'vitest'
import { bpmnFileOf } from '../../src/editors/bpmn/bpmnAdapter.ts'

const element = {} as Element

describe('bpmnFileOf', () => {
  it('reads bpmnFilePath from slidev-addon-diagram-js components', () => {
    for (const name of ['Bpmn', 'BpmnModeler', 'BpmnTokenSimulation', 'BpmnPathSimulation', 'BpmnExplore']) {
      expect(bpmnFileOf({ element, componentName: name, props: { bpmnFilePath: '/order.bpmn' } })).toBe('/order.bpmn')
    }
  })

  it("reads any .bpmn prop of other components, such as a layout's `diagram`", () => {
    expect(
      bpmnFileOf({ element, componentName: 'bpmn', props: { diagram: '/resources/a/x.bpmn', height: '300px' } }),
    ).toBe('/resources/a/x.bpmn')
  })

  it('ignores plain elements and components without a BPMN file', () => {
    expect(bpmnFileOf({ element, componentName: null, props: { src: '/x.bpmn' } })).toBeNull()
    expect(bpmnFileOf({ element, componentName: 'DmnTable', props: { dmnFilePath: '/x.dmn' } })).toBeNull()
  })
})
