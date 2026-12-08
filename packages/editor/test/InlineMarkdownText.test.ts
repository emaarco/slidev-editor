import { createMarkdownExit } from 'markdown-exit'
import { describe, expect, it } from 'vitest'
import { toVisibleText } from '../src/shared/visibleText.ts'
import { InlineMarkdownText } from '../src/server/text/InlineMarkdownText.ts'
import { htmlToText } from '../src/server/text/renderedText.ts'
import { UnsafeEditError } from '../src/server/text/TextOccurrence.ts'

const markdown = createMarkdownExit({ html: true, linkify: true })

/** The first candidate that renders the new text, as the Markdown occurrence picks it. */
function edit(source: string, oldText: string, newText: string): string {
  const inline = new InlineMarkdownText(source)
  const results = inline.edits(oldText, newText).map((candidate) => inline.apply(candidate))
  return results.find((result) => toVisibleText(htmlToText(markdown.renderInline(result))) === newText) ?? results[0]!
}

describe('InlineMarkdownText', () => {
  it('replaces a word inside bold and keeps the markers', () => {
    expect(edit('Hello **world**', 'Hello world', 'Hello Earth')).toBe('Hello **Earth**')
  })

  it('appends after formatted text the way typing does (inside the formatting)', () => {
    expect(edit('A **b**', 'A b', 'A bc')).toBe('A **bc**')
  })

  it('keeps plain text around inline code and edits inside the code span without escaping', () => {
    expect(edit('Run `npm i` now', 'Run npm i now', 'Run npm ci now')).toBe('Run `npm ci` now')
  })

  it('keeps link destinations and edits the label', () => {
    expect(edit('See [the docs](https://sli.dev/guide) here', 'See the docs here', 'See the guide here')).toBe(
      'See [the guide](https://sli.dev/guide) here',
    )
  })

  it('leaves images untouched (their alt text is not visible text)', () => {
    expect(edit('![logo](/a.png) Brand', 'Brand', 'Brands')).toBe('![logo](/a.png) Brands')
  })

  it('removes markers that would be left empty when a formatted word is deleted', () => {
    expect(edit('Keep **this** word', 'Keep this word', 'Keep word')).toBe('Keep word')
  })

  it('escapes typed Markdown syntax so it shows as typed', () => {
    expect(edit('Price', 'Price', 'Price *2* [x]')).toBe('Price \\*2\\* \\[x\\]')
  })

  it('escapes a typed list marker at the start of a line', () => {
    expect(edit('item', 'item', '- item')).toBe('\\- item')
  })

  it('understands entities and backslash escapes in the source', () => {
    expect(edit('Tom &amp; Jerry \\*', 'Tom & Jerry *', 'Tom & Jerry! *')).toBe('Tom &amp; Jerry! \\*')
  })

  it('treats inline HTML tags as markup', () => {
    expect(edit('Press <kbd>Ctrl</kbd> twice', 'Press Ctrl twice', 'Press Ctrl once')).toBe(
      'Press <kbd>Ctrl</kbd> once',
    )
  })

  it('refuses when the visible text does not come from this source', () => {
    expect(() => new InlineMarkdownText('Hello {{ name }}').edits('Hello Ada', 'Hello Bob')).toThrow(UnsafeEditError)
  })

  it('refuses a backtick inside inline code', () => {
    expect(() => new InlineMarkdownText('`a`').edits('a', 'a`b')).toThrow(UnsafeEditError)
  })
})
