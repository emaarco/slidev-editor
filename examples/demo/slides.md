---
title: slidev-addon-editor
theme: '@miragon/slidev-toolkit'
colorSchema: light
layout: cover
eyebrow: slidev-addon-editor
addons:
  - slidev-addon-diagram-js
  - slidev-addon-editor
  - slidev-addon-text-file-editor
# Chapter resources are served at /resources/<chapter>/… (see vite.config.ts);
# this tells the editors which file such a URL is.
editorAddon:
  assets:
    - url: /resources/:chapter/*
      file: chapter/:chapter/resources/*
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

<TextFile src="/hello.txt" />

---
layout: content
title: Decisions and maps
eyebrow: Diagrams of slidev-addon-diagram-js
---

<div class="grid grid-cols-2 gap-6">
  <DmnDrd dmnFilePath="/dinner.dmn" height="320px" />
  <WardleyMap wardleyMapFilePath="/tea-shop.owm" height="320px" />
</div>

---
layout: content
title: Teams and events
eyebrow: Diagrams of slidev-addon-diagram-js
---

<div class="grid grid-cols-2 gap-6">
  <TeamTopologies teamTopologiesFilePath="/online-shop.tt" height="320px" />
  <EventStorming eventStormingFilePath="/order-checkout.storm" height="320px" />
</div>

---
layout: bpmn
title: A layout that shows a diagram
eyebrow: Diagram and text on one slide
diagram: /recruitment.bpmn
mode: static
height: 300px
---

Click the diagram to change the process, or this caption to change the text.
