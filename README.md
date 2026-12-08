# ✏️ slidev-addon-editor

[![npm version](https://img.shields.io/npm/v/slidev-addon-editor)](https://www.npmjs.com/package/slidev-addon-editor)
[![license](https://img.shields.io/github/license/emaarco/slidev-editor)](LICENSE)

![In slidev dev, the pencil in the bottom bar turns on edit mode; hovering marks the title, a click into a paragraph turns "bold" into "boldest" on the slide, then a card's title is extended, and each Enter shows where in slides.md it was saved](docs/images/edit-text.gif)

**Click a text or a diagram on your slide, change it there, and it is saved in your deck's files.**

slidev-addon-editor is a [Slidev](https://sli.dev) addon for `slidev dev`. It is pre-1.0.

## Why

Fixing one word means finding the right Markdown line, frontmatter key or component prop. Diagrams are worse: you
leave the deck, open another tool, export and come back.

## What you get

- **Text edited on the slide.** Headings, lists, tables, layout titles from frontmatter and component props such as
  `<Card title>`; formatting stays as written ([what can be edited](docs/text-editing.md)).
- **Diagrams in their own editor.** A BPMN diagram (a [slidev-addon-diagram-js](https://github.com/emaarco/slidev-addon-diagram-js)
  component, or any component prop ending in `.bpmn`) opens in the bpmn.io modeler, an Excalidraw drawing
  (`.excalidraw`, `.excalidraw.json`, `.excalidraw.svg` with the scene embedded) in Excalidraw; **Save** writes the
  file.
- **Nothing silently overwritten.** If a text has no single source or its file changed on disk, nothing is written and
  you can open the source instead.
- **Only while you write.** Edit mode exists only in `slidev dev` on your own computer; builds, exports, presenter view
  and `--remote` viewers never get it.

Opening a diagram from the slide, changing it and saving it:

![A click on a BPMN diagram opens the bpmn.io modeler over the slide; a task is renamed to "Send contract", saved and closed, and the slide shows the new name. Then an Excalidraw drawing opens in Excalidraw, a rectangle is added, saved, and the slide shows it](docs/images/edit-diagrams.gif)

## Install

You need Slidev 53+, Node.js 22.12+ and npm (pnpm was not tested). In your deck:

```bash
npm install slidev-addon-editor
```

Then add it to your deck's headmatter:

```yaml
addons:
  - slidev-addon-editor
```

It brings the BPMN and Excalidraw editors along. Diagrams outside `public/`, like the Miragon deck's
`chapter/<name>/resources/`, need [three lines of headmatter](docs/editor-contract.md#asset-folders).

Does your deck use [slidev-addon-diagram-js](https://github.com/emaarco/slidev-addon-diagram-js) (2.19)? Add
`slidev-addon-editor-diagram-js` the same way, and its BPMN, DMN, Wardley Map, Team Topologies and Event Storming
diagrams open in diagram-js' own modelers.

## Get started

1. Run `slidev`, move the pointer to the bottom-left corner and click the pencil.
2. Click a text, type, and press **Enter**; **Escape** cancels.
3. Click a diagram, change it, and click **Save**; the slide shows the change.

## Help and feedback

- **Documentation:** [text editing](docs/text-editing.md) with everything that can and cannot be edited.
- **For addon authors:** register your own editor through the [editor contract](docs/editor-contract.md); the
  [architecture](docs/architecture.md) shows how the core and the editors fit together.
- **Background:** the [survey of existing solutions](docs/research.md), including Slidev's own editor and
  `slidev-addon-studio`.
- **Bugs and ideas:** [open an issue](../../issues).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

- [Slidev](https://sli.dev), [bpmn-js](https://github.com/bpmn-io/bpmn-js) by bpmn.io and
  [Excalidraw](https://github.com/excalidraw/excalidraw)
- [slidev-addon-diagram-js](https://github.com/emaarco/slidev-addon-diagram-js) and the
  [Miragon deck](https://github.com/Miragon/brand-toolbox/tree/main/kits/slidev)

## License

[MIT](LICENSE) © Marco Schäck
