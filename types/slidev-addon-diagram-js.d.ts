// Type-checking stand-in for the slidev-addon-diagram-js sources the diagram-js editors load: the package ships
// TypeScript sources written for its own compiler settings, not for this repository's strict ones. The adapter
// relies only on the shapes in packages/editor/src/editors/diagram-js/notations.ts.
import type { ModelerNotation, ThemeName } from '../packages/editor/src/editors/diagram-js/notations.ts'

export interface DiagramTheme {
  readonly __theme: ThemeName
}
export const DiagramTheme: new (name?: ThemeName) => DiagramTheme
export const BpmnModelerNotation: new (
  options: { engine?: string; tokenSimulation: boolean; transactionBoundaries: boolean },
  theme: DiagramTheme,
) => ModelerNotation
export const DmnModelerNotation: new (options: { engine?: string }, theme: DiagramTheme) => ModelerNotation
export const WardleyMapNotation: new (theme: DiagramTheme) => ModelerNotation
export const TeamTopologiesNotation: new (theme: DiagramTheme) => ModelerNotation
export const EventStormingNotation: new (theme: DiagramTheme) => ModelerNotation
