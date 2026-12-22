import { SourceSegment } from '../src/server/text/SourceSegment.ts'

export function segment(text: string, firstLine = 0): SourceSegment {
  return new SourceSegment({ absoluteFile: '/deck/slides.md', offset: 0, text, firstLine })
}
