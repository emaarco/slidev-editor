import type { EditCandidate } from 'slidev-addon-editor/contract'

/** What the adapter needs of a slidev-addon-diagram-js modeler session (its `ModelerSession`). */
export interface ModelerSession {
  exportChanges(): Promise<string | null>
  exportSource(): Promise<string>
  onChange(listener: (change: string) => void): void
  fit(): void
  destroy(): void
}

/** What the adapter needs of a slidev-addon-diagram-js notation (its `ModelerNotation`). */
export interface ModelerNotation {
  readonly hasPropertiesPanel?: boolean
  openModeler(
    source: string,
    containers: { canvas: HTMLElement; propertiesPanel?: HTMLElement },
  ): Promise<ModelerSession>
}

export type ThemeName = 'light' | 'dark'

/** A notation of slidev-addon-diagram-js and how its components name their file. */
export interface DiagramJsNotation {
  readonly id: string
  readonly label: string
  /** The components that show such a file, all with the same file prop. */
  readonly components: readonly string[]
  readonly filePathProp: string
  readonly extensions: readonly string[]
  /** Loads slidev-addon-diagram-js' modeler for this notation; only when an editor window opens. */
  load(props: EditCandidate['props'], theme: ThemeName): Promise<{ notation: ModelerNotation; styles?: string }>
}

const engineOf = (props: EditCandidate['props']) => (typeof props.engine === 'string' ? props.engine : undefined)

/**
 * The notations slidev-addon-diagram-js renders and models. The modules are its own sources (`src/…`), loaded on
 * demand, so this package works with exactly the minor version its peer dependency names.
 */
export const DIAGRAM_JS_NOTATIONS: readonly DiagramJsNotation[] = [
  {
    id: 'diagram-js-bpmn',
    label: 'BPMN modeler',
    components: ['Bpmn', 'BpmnModeler', 'BpmnTokenSimulation', 'BpmnPathSimulation', 'BpmnExplore'],
    filePathProp: 'bpmnFilePath',
    extensions: ['.bpmn'],
    async load(props, theme) {
      const [{ BpmnModelerNotation }, { DiagramTheme }] = await Promise.all([
        import('slidev-addon-diagram-js/src/bpmn/BpmnModelerNotation'),
        import('slidev-addon-diagram-js/src/shared/lib/DiagramTheme'),
        import('slidev-addon-diagram-js/src/bpmn/bpmn.css'),
      ])
      const options = { engine: engineOf(props), tokenSimulation: false, transactionBoundaries: false }
      return { notation: new BpmnModelerNotation(options, new DiagramTheme(theme)) }
    },
  },
  {
    id: 'diagram-js-dmn',
    label: 'DMN modeler',
    components: ['DmnDrd', 'DmnModeler', 'DmnSimulate', 'DmnTable'],
    filePathProp: 'dmnFilePath',
    extensions: ['.dmn'],
    async load(props, theme) {
      const [{ DmnModelerNotation }, { DiagramTheme }] = await Promise.all([
        import('slidev-addon-diagram-js/src/dmn/DmnModelerNotation'),
        import('slidev-addon-diagram-js/src/shared/lib/DiagramTheme'),
        import('slidev-addon-diagram-js/src/dmn/dmn.css'),
      ])
      return { notation: new DmnModelerNotation({ engine: engineOf(props) }, new DiagramTheme(theme)) }
    },
  },
  {
    id: 'diagram-js-wardley-map',
    label: 'Wardley Map modeler',
    components: ['WardleyMap', 'WardleyMapExplore', 'WardleyMapModeler'],
    filePathProp: 'wardleyMapFilePath',
    extensions: ['.owm', '.wmap'],
    async load(_, theme) {
      const [{ WardleyMapNotation }, { DiagramTheme }, { default: styles }] = await Promise.all([
        import('slidev-addon-diagram-js/src/wardley-maps/WardleyMapNotation'),
        import('slidev-addon-diagram-js/src/shared/lib/DiagramTheme'),
        import('@miragon/wardley-renderer/assets/wardley.css?inline'),
      ])
      return { notation: new WardleyMapNotation(new DiagramTheme(theme)), styles }
    },
  },
  {
    id: 'diagram-js-team-topologies',
    label: 'Team Topologies modeler',
    components: ['TeamTopologies', 'TeamTopologiesModeler'],
    filePathProp: 'teamTopologiesFilePath',
    extensions: ['.tt', '.ttm.json'],
    async load(_, theme) {
      const [{ TeamTopologiesNotation }, { DiagramTheme }, { default: styles }] = await Promise.all([
        import('slidev-addon-diagram-js/src/team-topologies/TeamTopologiesNotation'),
        import('slidev-addon-diagram-js/src/shared/lib/DiagramTheme'),
        import('@miragon/team-topologies-renderer/assets/team-topologies.css?inline'),
      ])
      return { notation: new TeamTopologiesNotation(new DiagramTheme(theme)), styles }
    },
  },
  {
    id: 'diagram-js-event-storming',
    label: 'Event Storming modeler',
    components: ['EventStorming', 'EventStormingModeler'],
    filePathProp: 'eventStormingFilePath',
    extensions: ['.storm'],
    async load(_, theme) {
      const [{ EventStormingNotation }, { DiagramTheme }, { default: styles }] = await Promise.all([
        import('slidev-addon-diagram-js/src/event-storming/EventStormingNotation'),
        import('slidev-addon-diagram-js/src/shared/lib/DiagramTheme'),
        import('@miragon/event-storming-renderer/assets/event-storming.css?inline'),
      ])
      return { notation: new EventStormingNotation(new DiagramTheme(theme)), styles }
    },
  },
]
