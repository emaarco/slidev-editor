import { describe, expect, it } from 'vitest'
import { SlideText } from '../src/server/text/SlideText.ts'
import { UnsafeEditError } from '../src/server/text/TextOccurrence.ts'
import { segment } from './fixtures.ts'

function slide(body: string, frontmatter?: string, importer?: string): SlideText {
  return new SlideText({
    body: segment(body),
    frontmatter: frontmatter === undefined ? null : segment(frontmatter),
    importerFrontmatter: importer === undefined ? [] : [segment(importer)],
  })
}

function rewriteOnly(text: SlideText, oldText: string, newText: string): string {
  const occurrences = text.occurrencesOf(oldText)
  expect(occurrences).toHaveLength(1)
  return occurrences[0]!.rewrite(oldText, newText)
}

describe('SlideText: Markdown', () => {
  const body = [
    '',
    '# Hello **world**',
    '',
    'A paragraph with `code`',
    'over two lines.',
    '',
    '- first *item*',
    '  - nested item',
    '- second',
    '',
    '> quoted text',
    '',
    '| Name | Role |',
    '|------|------|',
    '| Ada  | Dev  |',
    '',
    '```ts',
    'const nested = "item"',
    '```',
    '',
  ].join('\n')

  it('edits a heading and keeps the bold markers', () => {
    expect(rewriteOnly(slide(body), 'Hello world', 'Hello Slidev')).toContain('# Hello **Slidev**\n')
  })

  it('edits a paragraph that spans two lines', () => {
    const result = rewriteOnly(
      slide(body),
      'A paragraph with code over two lines.',
      'A paragraph with code over three lines.',
    )
    expect(result).toContain('A paragraph with `code`\nover three lines.')
  })

  it('edits a nested list item and leaves its parent alone', () => {
    const result = rewriteOnly(slide(body), 'nested item', 'nested point')
    expect(result).toContain('- first *item*\n  - nested point\n- second')
  })

  it('edits a quote and a table cell', () => {
    expect(rewriteOnly(slide(body), 'quoted text', 'cited text')).toContain('> cited text')
    expect(rewriteOnly(slide(body), 'Dev', 'Lead')).toContain('| Ada  | Lead  |')
  })

  it('never offers text inside a code block', () => {
    expect(slide(body).occurrencesOf('const nested = "item"')).toHaveLength(0)
  })

  it('reports the source line of the occurrence', () => {
    const [occurrence] = slide(body).occurrencesOf('second')
    expect(occurrence!.segment.fileLineAt(occurrence!.start)).toBe(9)
  })

  it('escapes a typed heading marker so a paragraph stays a paragraph', () => {
    const [occurrence] = slide('\nPlain\n').occurrencesOf('Plain')
    expect(occurrence!.rewrite('Plain', '# Plain')).toBe('\n\\# Plain\n')
  })

  it('finds every block with identical text so the caller can disambiguate', () => {
    expect(slide('- same\n- same\n').occurrencesOf('same')).toHaveLength(2)
  })

  it('refuses text that the browser shows but the source does not contain', () => {
    expect(slide('# {{ $slidev.nav.currentPage }}').occurrencesOf('3')).toHaveLength(0)
  })
})

describe('SlideText: frontmatter', () => {
  it('edits a plain scalar and keeps comments and order', () => {
    const frontmatter = 'layout: content # the layout\ntitle: What is in here\neyebrow: 01 - Welcome\n'
    const result = rewriteOnly(slide('\nBody\n', frontmatter), 'What is in here', 'What is inside')
    expect(result).toBe('layout: content # the layout\ntitle: What is inside\neyebrow: 01 - Welcome\n')
  })

  it('quotes a value that would otherwise not be valid YAML', () => {
    const result = rewriteOnly(slide('\nBody\n', 'title: Plain\n'), 'Plain', 'Key: value # not a comment')
    expect(result).toBe('title: "Key: value # not a comment"\n')
  })

  it('keeps the quoting style of a quoted value', () => {
    expect(rewriteOnly(slide('\nBody\n', "title: 'It''s here'\n"), "It's here", "It's there")).toBe(
      "title: 'It''s there'\n",
    )
  })

  it('finds nested values such as list items', () => {
    const result = rewriteOnly(slide('\n', 'items:\n  - label: Alpha\n  - label: Beta\n'), 'Beta', 'Gamma')
    expect(result).toBe('items:\n  - label: Alpha\n  - label: Gamma\n')
  })

  it('refuses block scalars', () => {
    const [occurrence] = slide('\n', 'title: |\n  Multi\n').occurrencesOf('Multi')
    expect(() => occurrence!.rewrite('Multi', 'Single')).toThrow(UnsafeEditError)
  })

  it('looks at the frontmatter of the file that imports the slide', () => {
    const occurrences = slide('\n# Sub\n', undefined, 'src: ./sub.md\ntitle: Overridden\n').occurrencesOf('Overridden')
    expect(occurrences).toHaveLength(1)
    expect(occurrences[0]!.kind).toBe('frontmatter `title`')
  })
})

describe('SlideText: HTML and components', () => {
  it('edits a static component prop', () => {
    const result = rewriteOnly(
      slide('\n<Card title="Fast feedback" icon="zap">\n\nBody\n\n</Card>\n'),
      'Fast feedback',
      'Quick "feedback"',
    )
    expect(result).toContain('<Card title="Quick &quot;feedback&quot;" icon="zap">')
  })

  it('never offers bound props or non-text attributes', () => {
    const text = slide('\n<Card :title="\'Bound\'" class="Bound">x</Card>\n')
    expect(text.occurrencesOf('Bound')).toHaveLength(0)
  })

  it('edits text between tags and escapes HTML', () => {
    const result = rewriteOnly(slide('\n<div class="note">Remember this</div>\n'), 'Remember this', 'a < b & c')
    expect(result).toContain('<div class="note">a &lt; b &amp; c</div>')
  })

  it('uses the Markdown block, not a duplicate HTML text match, for Markdown inside a component', () => {
    const occurrences = slide('\n<Card>\n\nInner text\n\n</Card>\n').occurrencesOf('Inner text')
    expect(occurrences).toHaveLength(1)
    expect(occurrences[0]!.kind).toBe('Markdown paragraph')
  })

  it('refuses Vue interpolation in typed text', () => {
    const [occurrence] = slide('\n<span>Hi</span>\n').occurrencesOf('Hi')
    expect(() => occurrence!.rewrite('Hi', '{{ secret }}')).toThrow(UnsafeEditError)
  })

  it('ignores HTML comments and code spans', () => {
    expect(slide('\n<!-- <b>Hidden</b> -->\n\n`<b>Code</b>`\n').occurrencesOf('Hidden')).toHaveLength(0)
  })
})
