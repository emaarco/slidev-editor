# Editing text on the slide

Turn on edit mode with the pencil in Slidev's bottom bar, then click a text on the slide. It becomes editable where it
is, in the slide's own font and size. **Enter** or a click elsewhere saves, **Escape** cancels. A notification names
the file and line that changed; the slide re-renders from the saved file a moment later.

## What you can edit

| Text on the slide | Written in the source as | Example | Saved as |
|---|---|---|---|
| Heading | Markdown heading | `# Hello **world**` | the heading text, markup kept |
| Paragraph, also across several lines | Markdown paragraph | `A **bold** claim` | the changed words only |
| List item, nested list item | Markdown list | `- Second point` | that item only, never its sub-list |
| Quote | Markdown blockquote | `> cited text` | the quoted text |
| Table cell | Markdown table | `\| Ada \| Dev \|` | that cell |
| Text inside a component, as Markdown | Markdown inside a tag | `<Card>`, blank line, `Body`, blank line, `</Card>` | the paragraph |
| Title, eyebrow or any other frontmatter string a layout shows | YAML frontmatter | `title: What is in here` | that value, quoted only if YAML needs it |
| A component's text prop | static attribute | `<Card title="Fast feedback">` | the attribute value, HTML-escaped |
| Text written as HTML | text between tags | `<div class="note">Remember this</div>` | the text, HTML-escaped |
| Text of an imported slide (`src: ./chapter.md`) | any of the above in the imported file | | in the imported file; a title overridden by the importing slide is written there |

Inline formatting stays as it was written: change `world` in `Hello **world**` and the file reads
`Hello **Earth**`. Typing at the end of a formatted word continues the formatting, as in other editors. Characters
that are Markdown syntax are escaped, so `*` typed on the slide shows as `*` and does not start emphasis.

## What is refused, and what to do instead

When the text cannot be traced to exactly one place, nothing is written. A notification says why and offers
**Open in IDE** (the slide's file at the slide's line) and **Show Slidev editor**.

| Case | Why |
|---|---|
| Text a layout or component writes itself (footer, slide number, a label in a component's template) | It is not in the slide's source; changing the component would change every slide that uses it |
| Computed text (`{{ $slidev.nav.currentPage }}`, `:title="…"` bound props) | The source holds an expression, not the text |
| The same text twice on a slide where the order on screen does not match the source | The place cannot be told apart |
| Code blocks, Mermaid, KaTeX, SVG and diagrams | Not text editing; diagrams open in their editor (see the [editor contract](editor-contract.md)) |
| A block that contains math (`$x^2$`) | The slide shows rendered math, the source holds TeX; the two cannot be lined up |
| Multi-line YAML values (`title: |`) | The value spans several lines |
| Empty text, `{{` or `}}` | Use the source to remove an element; `{{ }}` is Vue syntax in a slide |
| The slide's file changed on disk and the deck has not reloaded it yet | The server waits up to two seconds, then refuses; try again |
| The source changed while you typed (your editor, git) | Your edit is discarded with a notice; the slide shows the new source |

## Safety

- Every save re-reads the file and finds the text again; it never writes on the basis of an earlier read.
- A Markdown change is verified before it is written: the slide's Markdown is parsed again, and it must show exactly
  the typed text in that block, every other block unchanged, and the same block structure (a typed `- ` cannot turn a
  paragraph into a list).
- A frontmatter change is verified by parsing the YAML again: only that value may differ.
- Only files that belong to the deck (the entry file and the files it imports) are written, and only for a browser on
  the computer that runs `slidev`.

## Limits

- Text only: bold, italic, links and headings are not added or removed on the slide (Ctrl/Cmd+B is ignored). Change
  formatting in the source.
- One line per edit: Enter saves, so a line break cannot be typed. Pasted text arrives as one line.
- A slide imported several times shares one file; an edit changes every place it is imported.
- Elements hidden behind a click (`v-click`) can be edited once they are revealed. Hidden copies of the same text still
  count when the place is worked out.
- Edit mode is a setting of the browser tab. Turn it off in the window you present from, or present from a built deck.
- Frontmatter written as a ```` ```yaml ```` block at the start of a slide, and task-list items (`- [ ] item`), are not supported.
- Files with Windows line endings (CRLF) were not tested.
