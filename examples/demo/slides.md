---
title: slidev-addon-editor
theme: '@miragon/slidev-toolkit'
colorSchema: light
layout: cover
eyebrow: slidev-addon-editor
addons:
  - slidev-addon-diagram-js
  - slidev-addon-editor
---

# Edit **your slides** where they are

Turn on edit mode with the pencil in the bottom bar, then click any text.

---
layout: content
title: Text you can click
eyebrow: Markdown, frontmatter and components
---

## Headings and paragraphs

A paragraph with **bold**, *italic*, `code` and a [link](https://sli.dev).

- First point
- Second point with **emphasis**
  - A nested point

<Card title="A component prop">

Markdown inside a component.

</Card>

---
src: ./chapter/01-diagrams/01-diagrams.md
---

---
layout: content
title: What stays read-only
eyebrow: Limits
---

This is slide {{ $slidev.nav.currentPage }}: the number is computed, so this paragraph is refused with a hint.

```ts
// Code blocks are never edited in place.
const answer = 42
```
