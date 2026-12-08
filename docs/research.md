# Survey: editing on the slide in Slidev (December 2026)

What already exists for editing text and diagrams directly on a Slidev slide, what this project reuses, and why it
adds its own addon. Checked on 2026-12-07; every version below is the one installed and run, unless marked otherwise.

## Versions checked

| Package / repository | Version | How it was checked |
|---|---|---|
| `@slidev/cli`, `@slidev/client`, `@slidev/parser`, `@slidev/types` | 53.2.1 (npm `latest`, published 2026-11-29) | installed; source of the dev server (`@slidev/cli/dist/serve-*.mjs`) and the client read |
| `vue` / `vite` | 3.5.46 (pinned by the Miragon theme) / 8.4.1 | installed |
| [Miragon/slidev-deck-template](https://github.com/Miragon/slidev-deck-template) | now redirects to [Miragon/brand-toolbox](https://github.com/Miragon/brand-toolbox), `kits/slidev` | cloned at `main` (2026-11-19); deck copied and run |
| `@miragon/slidev-toolkit` | 2.9.0 | installed in a copy of the reference deck |
| [emaarco/slidev-addon-bpmn](https://github.com/emaarco/slidev-addon-bpmn) | now redirects to `emaarco/slidev-addon-diagram-js`, npm `slidev-addon-diagram-js` 2.18.0 | cloned; installed |
| [emaarco/slidev-addon-dmn](https://github.com/emaarco/slidev-addon-dmn) | README only; replaced by `slidev-addon-diagram-js` | cloned |
| `slidev-addon-studio` ([repo](https://github.com/BobTheShoplifter/slidev-addon-studio)) | 0.3.1 (last commit 2026-08-31), listed in Slidev's addon gallery ([slidevjs/slidev#2709](https://github.com/slidevjs/slidev/pull/2709)) | cloned; installed and tried in the Miragon deck |
| `slidev-addon-excalidraw` ([repo](https://github.com/haydenull/slidev-addon-excalidraw)) | 1.1.1 | README and component read, not installed |
| `slidev-addon-tldraw` | 0.5.1 | npm metadata only |
| `@excalidraw/excalidraw` / `bpmn-js` | 0.18.1 / 18.33.1 | installed, used by the editors here |

Not accessible or not used: the Slidev documentation site was not fetched; statements about Slidev below come from
the 53.2.1 source code, which is what runs. The repository this work lives in (`emaarco/slidev-editor`) is private.

## What Slidev itself offers

- **Side editor.** `slidev dev` has an editor next to the slide (the Edit button in the bottom bar). It reads and
  writes a slide through `GET`/`POST /__slidev/slides/<no>.json` (`createSlidesLoader` in the dev server). The
  endpoint has no origin or loopback check.
- **Positions written back.** `v-drag` writes an element's position into the Markdown through the same endpoint.
- **`{monaco-write}` code blocks** write a code block's content to a file.
- **Open in IDE.** `useNav().openInEditor()` calls Vite's `/__open-in-editor`.
- **Extension points an addon gets:** `setup/vite-plugins.ts` receives the resolved options, including every slide's
  source file and line range (`source.filepath`, `start`, `contentStart`, `end`, `raw`) and the `importChain` of
  slides pulled in with `src:`; `global-top.vue` and `custom-nav-controls.vue` add UI; `setup/main.ts` runs in the
  browser; each addon's `vite.config.ts` is merged; an addon can pull in other addons through `slidev.addons` in its
  `package.json`. The HMR event `slidev:update-slide` tells the browser a slide was reloaded.
- **Gaps:** no editing of text on the slide itself, and no registry for component editors. Slidev's own shortcut guard
  (`isInputting`) only knows `input` and `textarea`, so a `contenteditable` element needs `lockShortcuts()` (public
  API) or Space pages through the deck while you type.

## slidev-addon-studio 0.3.1

A full visual editor (select, drag, resize, animate, insert, reorder slides) that edits text on the canvas. Tried in a
copy of the Miragon deck on Slidev 53.2.1:

- **Works:** double-clicking a list item on an imported chapter slide, typing and applying wrote the change into
  `chapter/01-intro/01-intro.md` with the `**bold**` markup intact.
- **Does not cover the Miragon deck's layout text:** the slide title and eyebrow come from frontmatter and are
  rendered by the Miragon layouts. Studio edits those on the canvas only when the layout marks them with
  `data-studio-prop`, which the Miragon toolkit does not; otherwise they are in Studio's Layout panel. Component props
  such as `<Card title="…">` are edited in its Element panel, not on the slide.
- **No editor contract:** there is no API for another addon to open a specialised editor for a component. Its
  extension point (`<studio>` blocks) describes component props for its own panels.
- **Writes through Slidev's endpoint**, which re-saves the whole slide and has no conflict check of its own.
- It claims `slidev.markdown.markdownSetup`, a single slot in the Vite config.

## slidev-addon-diagram-js 2.18.0

Renders BPMN, DMN, Team Topologies, Wardley Maps and Event Storming from their files. The interactive components open
a modeler in a window over the slide, and with the `save` prop they write the file back into `public/` through their
own dev-server endpoint, with a hash check and a loopback guard. That covers editing for `<BpmnModeler save>` and its
siblings. It does not cover the static `<Bpmn>`, a file outside `public/` (the Miragon deck keeps diagrams in
`chapter/<name>/resources/`), or opening its modeler from outside the component: the workspace is not a public API.

## Excalidraw in the Miragon deck and in addons

- The Miragon deck draws diagrams as `.excalidraw.svg` with the scene embedded, shown by `layout: excalidraw`
  (`diagram:`), `<Figure src>` and layouts with an `image:`. The deck's `vite.config.ts` serves
  `chapter/<name>/resources/*` at `/resources/<name>/*`. The validator requires a committed file to keep a light,
  full-canvas background rectangle (`excalidraw-committed-light`). Editing happens in the IDE's Excalidraw plugin.
- `slidev-addon-excalidraw` renders `.excalidraw` JSON from `public/` (`<Excalidraw drawFilePath>`); it does not edit.
- `slidev-addon-tldraw` edits tldraw drawings, a different tool.

## Decision

| Requirement | Existing answer | This project |
|---|---|---|
| Edit Markdown text on the slide | Studio (verified) | Reimplemented, because the edit mode must be one mode with the component editors and Studio has no extension point. Running both addons in one deck was not tested. |
| Edit layout/frontmatter text and component props on the slide (Miragon titles, eyebrows, `<Card title>`) | Not on the canvas without changing the Miragon toolkit | Implemented, without changes to layouts |
| Open a specialised editor for a component | Only inside diagram-js components with `save` | Open, typed, versioned contract with registry |
| BPMN editor | bpmn-js inside diagram-js | Adapter around the bpmn-js `Modeler` (no new modeler) |
| Excalidraw editor | none in Slidev | Adapter around `@excalidraw/excalidraw` (no new editor) |
| Safe write-back | Slidev endpoint: no conflict check, no loopback guard | Own endpoints: loopback and same-origin only, re-resolve on every write, hash check for files, verified rewrite |

The editors are reused, not rebuilt: the BPMN editor is the bpmn.io modeler and the drawing editor is Excalidraw. The
diagram-js addon stays the renderer; its own Save keeps working for the components that have it.
