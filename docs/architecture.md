# Architecture

## How the pieces fit together

`slidev-addon-editor` is one Slidev addon with two parts:

- **The core** is the host. It owns edit mode, text editing, the editor window and the dev-server endpoints, and it
  knows no editor.
- **The editors** (BPMN, Excalidraw, the notations of slidev-addon-diagram-js) are adapters. Each one registers itself
  through the core's public contract, and the core asks its registry which adapter claims the component that was
  clicked.

The built-in editors use the same public API as an editor from another addon: `slidev-addon-editor/contract` in the
browser, `slidev-addon-editor/server` in the dev server (`npm run lint:architecture` enforces it). A new editor is
a new adapter, in this package or in an addon of its own; the core does not change.

```mermaid
flowchart TB
  subgraph deck["Your Slidev deck (slidev dev)"]
    slides["slides.md + imported chapters<br/>public/, chapter resources"]
  end

  subgraph addon["slidev-addon-editor"]
    subgraph core["core (host)"]
      direction TB
      contract["contract<br/>EditorAdapter types · registerEditorAdapter"]
      registry["EditorRegistry<br/>matching · priority"]
      ui["Edit layer (browser)<br/>hover · text editing · editor window"]
      server["Dev-server plugin<br/>text resolve/commit · asset read/write<br/>allowEditableAssets"]
      contract --> registry
      ui --> registry
      ui -- "HTTP, loopback only" --> server
    end
    subgraph builtin["built-in editors (src/editors)"]
      bpmn["bpmn<br/>bpmn-js Modeler"]
      excalidraw["excalidraw<br/>Excalidraw"]
      diagramjs["diagram-js<br/>BPMN · DMN · Wardley · Team Topologies · Event Storming<br/>(modelers of slidev-addon-diagram-js)"]
    end
  end

  third["another addon's editor<br/>e.g. examples/text-file-editor"]

  bpmn -- "registerEditorAdapter()" --> contract
  excalidraw -- "registerEditorAdapter()" --> contract
  diagramjs -- "registerEditorAdapter()" --> contract
  third -- "registerEditorAdapter()" --> contract
  bpmn -. "allowEditableAssets('.bpmn')" .-> server
  excalidraw -. "allowEditableAssets('.excalidraw…')" .-> server
  diagramjs -. "allowEditableAssets('.dmn', '.owm', …)" .-> server
  third -. "allowEditableAssets(…)" .-> server

  server -- "reads and writes" --> slides
  deck -- "addons: [slidev-addon-editor]" --> addon
```

Solid arrows are browser code, dotted ones dev-server code. An editor in another addon lists `slidev-addon-editor`
under `slidev.addons` in its `package.json`, so a deck that installs it gets the core with it.

At runtime one click goes through the pieces like this:

```mermaid
sequenceDiagram
  actor P as Person
  participant L as Edit layer (core)
  participant R as Registry (core)
  participant A as Adapter (editor)
  participant S as Dev server (core)
  participant F as Deck files

  P->>L: clicks a diagram on the slide
  L->>R: candidates at the pointer (elements, Vue components)
  R->>A: match(candidate)
  A-->>R: { url: '/order.bpmn' }
  L->>S: GET asset?url=/order.bpmn
  S->>F: read (only allowed types, inside the deck)
  S-->>L: content + hash
  L->>A: mount(container, content)
  P->>A: edits in the modeler
  P->>L: Save
  L->>A: serialize()
  A-->>L: new file contents
  L->>S: POST asset {content, baseHash}
  S->>F: write, unless the file changed meanwhile
  P->>L: Close
  L->>A: destroy(); page reloads with the saved file
```

## Packages

| Path | Published as | Concern |
|---|---|---|
| `packages/editor` | `slidev-addon-editor` | The core and the built-in BPMN, Excalidraw and diagram-js editors |
| `examples/text-file-editor` | not published | The minimal third-party editor addon from the contract docs |
| `examples/demo` | not published | Miragon-themed demo deck; the end-to-end tests run against it |

Like other Slidev addons, the package ships TypeScript and Vue sources; Slidev's Vite compiles them, so there is no
separate build step.

### The diagram-js editors

`src/editors/diagram-js` opens the modelers slidev-addon-diagram-js already has (`ModelerNotation.openModeler`, with
`exportSource` to save and `fit` to centre), so a diagram looks and behaves as in diagram-js' own workspace. The
adapters claim diagram-js components by name and file prop (`dmnFilePath`, `wardleyMapFilePath`, …) with priority 1, so
a diagram-js `<Bpmn>` opens in diagram-js' BPMN modeler; the built-in one (`src/editors/bpmn`) opens every other
component with a `.bpmn` prop.

diagram-js has no public API for its modelers yet, so the editors load its sources (`slidev-addon-diagram-js/src/…`)
and `package.json` names the one minor version they were written against (`~2.19.2`). A diagram-js minor release means
a check and a new version of this package; a public export from diagram-js would end that.

slidev-addon-diagram-js is an optional peer dependency: a deck that does not install it does not get it. `server.ts`
looks for it when the dev server starts; without it, `setup/main.ts` registers none of these editors and the dev server
allows none of their file types, so Vite never resolves its sources. The renderers' stylesheets
(`@miragon/*-renderer`) come with slidev-addon-diagram-js and are resolved from it, not from this addon.

### One package now, more later

Why one package: [ADR-0001](adr/0001-one-package.md).

The editors ship inside the core for now, so a deck installs one addon. That costs decks that only edit text the
download of bpmn-js and Excalidraw with React (they are loaded only in `slidev dev` and never
reach a built deck).
Each folder under `src/editors` is laid out like an addon of its own (`<name>Adapter.ts` for the browser,
`server.ts` for the dev server), so moving one into its own package `slidev-addon-editor-<name>` means:

1. move the folder into `packages/editor-<name>` with a `package.json` that lists `slidev-addon-editor` under
   `slidev.addons` and as a peer dependency;
2. move its registration from `packages/editor/setup/main.ts` and `setup/vite-plugins.ts` into the new package's
   own `setup/` files, and its `optimizeDeps` entries into its `vite.config.ts`;
3. add the package to `release-please-config.json`.

No import changes, because the editors already import the core only by its package name.

## Core modules

```
packages/editor/
├── global-top.vue, custom-nav-controls.vue   Slidev entry points; load the UI lazily, in dev only
├── setup/main.ts                             Slidev entry point; registers the built-in editors, in dev only
├── setup/vite-plugins.ts                     Slidev entry point; the dev-server plugin and the editors' file types
├── vite.config.ts                            one copy of the registry (no pre-bundling), editor dependencies
└── src/
    ├── contract/        public editor contract: types, EDITOR_CONTRACT_VERSION, register/define
    ├── editors/         built-in editors, each like a separate addon: bpmn/, diagram-js/, excalidraw/
    ├── shared/          plain data shared by browser and server: HTTP protocol, visible-text rules
    ├── client/
    │   ├── api/         EditApi: the browser end of the endpoints
    │   ├── dom/         slideDom, textElements, editCandidates, editTarget: what a click on the slide edits
    │   ├── registry/    EditorRegistry (rules) and the session's instance
    │   ├── text/        TextEditSession: one in-place text edit
    │   ├── editors/     EditorSession: one editor window (load, mount, save, conflict, close)
    │   ├── notifications/  Notifications: short messages at the bottom of the screen
    │   ├── slidev/      SlidevBridge: everything asked of Slidev's client, in one place
    │   └── ui/          EditLayer (hover, click, routing), EditorWindow, NotificationStack, nav button
    └── server/
        ├── EditorPlugin.ts        Vite plugin, routes, the plugin API editor addons call
        ├── SlidevDeck.ts          port onto Slidev's resolved options
        ├── http/                  request guard, JSON helpers, request parsing
        ├── text/                  source location and rewriting of text
        └── assets/                which files editors may touch, reading and writing them
```

Dependencies point one way: `ui` → `text`/`editors` → `api`/`dom`/`registry`/`slidev`/`notifications` →
`contract`/`shared`. The built-in editors
in `src/editors` reach the core only through `slidev-addon-editor/contract` and `/server`. The server never
imports browser code, the browser imports only `shared` from the server side. `.dependency-cruiser.cjs` holds these rules,
and `guardrails/` proves that each one fires.

## Text: from a click to the file

```
click ─► textElements.textElementAt ─► textTargetOf {slide, visible text, occurrence}
      ─► POST text/resolve ─► DeckSources (read files, compare with Slidev's parsed slide)
                           ─► SlideText.occurrencesOf ─► MarkdownBody │ FrontmatterBlock │ HtmlLiterals
      ◄─ location or refusal
type in an editable copy of the element (the rendered element stays untouched; Vue owns it)
Enter ─► POST text/commit ─► locate again on fresh files ─► occurrence.rewrite(old, new) ─► verify ─► write file
      ─► Slidev's watcher reloads the slide ─► the copy is removed
```

- `TextOccurrence` is the seam between locating and rewriting: each kind (Markdown block, YAML scalar, HTML attribute,
  HTML text) knows its own syntax, escaping and verification.
- `InlineMarkdownText` maps every visible character to the source characters that produce it, so an edit of the
  visible text becomes the smallest source edit and formatting stays where it was.
- The server parses with `markdown-exit`, the parser Slidev uses.

## Editors: from a click to the file

```
hover ─► editCandidatesAt (elements, then Vue component instances) ─► EditorRegistry.matchesFor ─► outline
click ─► EditorSession.open ─► GET asset?url= (AssetPolicy decides) ─► adapter.mount(context)
Save  ─► adapter.serialize() ─► POST asset {content, baseHash} ─► AssetStore (hash check) ─► write
Close ─► adapter.destroy() ─► page reload when something was saved
```

## Development-only boundary

| Layer | Guard |
|---|---|
| Dev server | `setup/vite-plugins.ts` returns the plugin only for `options.mode === 'dev'` and not with `editor: false`; the plugin is `apply: 'serve'` |
| Browser bundle | `global-top.vue`, `custom-nav-controls.vue` and `setup/main.ts` import everything behind `import.meta.env.DEV`; a production build drops it (`npm run build` checks this) |
| Views | `SlidevBridge.isEditableView`: not in presenter, print/export, embedded or notes views, not on another machine |
| Requests | `requestRefusal`: loopback client and host name, same origin, JSON only |

## Tooling decisions

| Tool | Why |
|---|---|
| npm workspaces | The Miragon deck template and the diagram-js addon use npm; Slidev resolves addons from a deck's `node_modules`, which pnpm's strict layout makes fragile. Installing the addon into a pnpm deck was not tested |
| TypeScript 6 + `vue-tsc` | `vue-tsc` needs the JavaScript TypeScript API, which TypeScript 7 no longer ships; `types/slidev-client.d.ts` stands in for `@slidev/client`, whose sources do not compile under strict flags |
| Vitest | Vite-native, runs the server domain and the registry without a browser |
| Playwright | End-to-end against a real `slidev dev`: text, BPMN, Excalidraw, the example adapter, conflicts |
| oxlint + Prettier | Fast linting, type-aware through `oxlint-tsgolint`, with size limits and the encapsulation rules in `tooling/`; Prettier for formatting |
| dependency-cruiser, knip | Who may import whom, and nothing unused |

### React 18

The Excalidraw editor brings React 18.3.1, not 19. Excalidraw 0.18.1 accepts React 17 to 19, but one of its own
dependencies, `@radix-ui/react-tabs` 1.0.2, accepts React 18 at most. With React 19, npm (11 and 12) swaps React 18
and 19 back and forth while it resolves peer dependencies and never finishes installing the addon into a deck that has
no React yet, such as the Miragon deck. With React 18 every peer range is met and the install takes seconds. Dependabot
ignores React majors for this reason; lift the pin once Excalidraw's dependencies accept React 19.

