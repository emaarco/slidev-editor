import { isDeepStrictEqual } from 'node:util'
import { Document, isPair, isScalar, isSeq, parseDocument, type Scalar, visit } from 'yaml'
import { toVisibleText } from '../../shared/visibleText.ts'
import type { SourceSegment } from './SourceSegment.ts'
import { type TextOccurrence, UnsafeEditError } from './TextOccurrence.ts'

type PathKey = string | number

/** A string value in the YAML, the characters it takes up and the keys that lead to it. */
interface FoundScalar {
  readonly type: Scalar['type']
  readonly start: number
  readonly end: number
  readonly path: readonly PathKey[]
}

/**
 * A slide's YAML frontmatter. Layouts render some of its strings (`title`, `eyebrow`, …); this finds the string
 * scalars that show a given text and rewrites one of them in place, keeping comments, order and quoting style.
 */
export class FrontmatterBlock {
  constructor(readonly segment: SourceSegment) {}

  occurrencesOf(visibleText: string): TextOccurrence[] {
    const document = parseDocument(this.segment.text, { keepSourceTokens: true })
    if (document.errors.length > 0) return []
    const occurrences: TextOccurrence[] = []
    visit(document, {
      Scalar: (key, node, path) => {
        if (key === 'key' || typeof node.value !== 'string' || !node.range) return
        if (toVisibleText(node.value) !== visibleText) return
        const [start, end] = node.range
        const scalar = { type: node.type, start, end, path: FrontmatterBlock.keyPath(path, node) }
        occurrences.push(new FrontmatterScalarOccurrence(this.segment, scalar))
      },
    })
    return occurrences
  }

  private static keyPath(path: readonly unknown[], node: Scalar): PathKey[] {
    const keys: PathKey[] = []
    const chain = [...path, node]
    for (let index = 1; index < chain.length; index++) {
      const parent = chain[index - 1]
      const child = chain[index]
      if (isPair(child) && isScalar(child.key)) keys.push(String(child.key.value))
      else if (isSeq(parent)) keys.push(parent.items.indexOf(child))
    }
    return keys
  }
}

class FrontmatterScalarOccurrence implements TextOccurrence {
  readonly start: number
  readonly end: number
  readonly kind: string

  constructor(
    readonly segment: SourceSegment,
    private readonly scalar: FoundScalar,
  ) {
    this.start = scalar.start
    this.end = scalar.end
    this.kind = `frontmatter \`${scalar.path.join('.')}\``
  }

  rewrite(_oldText: string, newText: string): string {
    if (this.scalar.type === 'BLOCK_LITERAL' || this.scalar.type === 'BLOCK_FOLDED')
      throw new UnsafeEditError('Multi-line YAML values are edited in the source.')
    const replacement = FrontmatterScalarOccurrence.stringify(newText, this.scalar.type)
    const result = this.segment.withReplacement(this.start, this.end, replacement)
    this.verify(result, newText)
    return result
  }

  private static stringify(value: string, type: Scalar['type']): string {
    const document = new Document(value)
    if (isScalar(document.contents)) document.contents.type = type ?? 'PLAIN'
    const text = document.toString({ lineWidth: 0 }).trimEnd()
    if (text.includes('\n')) throw new UnsafeEditError('The value would need several YAML lines.')
    return text
  }

  private verify(edited: string, newText: string): void {
    const before = parseDocument(this.segment.text).toJS() as unknown
    const after = parseDocument(edited)
    if (after.errors.length > 0) throw new UnsafeEditError('The frontmatter would no longer be valid YAML.')
    const expected = structuredClone(before)
    setAtPath(expected, this.scalar.path, newText)
    if (!isDeepStrictEqual(after.toJS(), expected))
      throw new UnsafeEditError('The frontmatter would change in more than this value.')
  }
}

function setAtPath(target: unknown, path: readonly PathKey[], value: unknown): void {
  const last = path.at(-1)
  if (last === undefined) return
  let cursor = target as Record<PathKey, unknown>
  for (const key of path.slice(0, -1)) cursor = cursor[key] as Record<PathKey, unknown>
  cursor[last] = value
}
