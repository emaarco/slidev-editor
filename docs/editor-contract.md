# Editor contract (version 1)

The contract lets any Slidev addon offer a specialised editor for something on a slide: a BPMN modeler for a process
diagram, Excalidraw for a drawing, a form for a chart's data. In edit mode the person clicks the component, the host
(`slidev-addon-editor`) opens a window, your adapter runs its editor inside it, and the host saves the file.

The editors that come with the addon (BPMN, Excalidraw, diagram-js) are written against the same contract, with no
private access (`packages/editor/src/editors`; `npm run lint:architecture` keeps them to the public API).

## Responsibilities

| The host does | The adapter does |
|---|---|
| Finds the component instance under the pointer and offers it as a candidate | Says whether it edits that candidate and which file it shows (`match`) |
| Reads the file through the dev server and hands over its contents | Mounts its editor into the given container (`mount`) |
| Owns the window, Save, Close, the unsaved-changes prompt and Cmd/Ctrl+S | Reports unsaved changes (`setDirty`) |
| Writes the file, detects changes made on disk meanwhile, asks before overwriting | Produces the complete new file contents (`serialize`) |
| Reloads the slide view after a save, when the window closes | Releases everything it created (`destroy`) |
| Decides which files may be written at all (dev server) | Declares the file types it needs (`allowEditableAssets`) |

## API

```ts
import { defineEditorAdapter, registerEditorAdapter, EDITOR_CONTRACT_VERSION } from 'slidev-addon-editor/contract'
```

The module exports only types and these three values. Full type definitions with comments:
[`packages/editor/src/contract/EditorAdapter.ts`](../packages/editor/src/contract/EditorAdapter.ts).

```ts
interface EditorAdapter {
  readonly contractVersion: 1
  readonly id: string // unique, lowercase letters, digits and dashes: 'bpmn'
  readonly label: string // shown on the slide and in the window: 'BPMN modeler'
  readonly priority?: number // default 0, higher wins
  match(candidate: EditCandidate): EditableAsset | null
  mount(context: EditorContext): EditorInstance | Promise<EditorInstance>
}

interface EditCandidate {
  readonly element: Element
  readonly componentName: string | null // 'Bpmn', 'Figure', a layout name, or null for a plain element
  readonly props: Readonly<Record<string, unknown>> // component props, or the element's attributes
}

interface EditableAsset {
  readonly url: string // '/order.bpmn', 'resources/x/a.excalidraw.svg', as the prop holds it
}

interface EditorContext {
  readonly container: HTMLElement
  readonly asset: { readonly url: string; readonly file: string; readonly content: string }
  readonly candidate: EditCandidate // the claimed component instance, with its props
  readonly colorScheme: 'light' | 'dark'
  readonly signal: AbortSignal
  readonly setDirty: (dirty: boolean) => void
  readonly requestSave: () => void
}

interface EditorInstance {
  serialize(): string | Promise<string>
  saved?(): void
  destroy(): void
}
```

`registerEditorAdapter(adapter)` returns a function that unregisters it. `defineEditorAdapter` only helps the type
checker.

## Matching a component instance

On every pointer move in edit mode the host builds the candidates at the pointer, innermost first:

1. the element under the pointer and each ancestor up to the slide root, as `componentName: null` with the element's
   attributes as `props` (so an `<img src="/a.excalidraw.svg">` can be matched);
2. the Vue component instances that rendered that element, from the innermost to the slide's layout, with their
   resolved props (`<Bpmn bpmnFilePath="/order.bpmn">`, the Miragon `excalidraw` layout with its `diagram` prop).

The first candidate that any adapter claims wins. `match` is called often, so keep it pure and cheap: read props,
return the URL or `null`. A `match` that throws is logged and counts as `null`.

The host resolves the returned URL against the deck's base (`import.meta.env.BASE_URL`): root-relative stays,
deck-relative gets the base, same-origin absolute URLs become their path. Anything on another origin, `data:` and
`blob:` URLs are refused.

## Conflicts and priority

- **Different candidates:** the innermost claimed candidate wins, whatever the priorities.
- **Same candidate:** the adapter with the highest `priority` wins; on a tie, the one registered first. Built-in
  editors use priority 0, so an addon takes over a component from them with `priority: 1`.
- **Text in a claimed component:** text that shows one of the component's own string props, such as a
  `<Figure caption>` or a `<Card title>`, is edited as text on the slide; the rest of the component opens the editor.
- **Text in a claimed layout:** when the slide's layout itself is claimed (the Miragon `bpmn` layout with its `diagram`
  prop), every text the layout shows is edited as text, because its title and slots belong to the slide.
- **Same id:** registering a second adapter with an id already in use throws. Ids are global; prefix yours
  (`acme-chart`).

## Lifecycle

1. **Register** in your addon's `setup/main.ts`, in `slidev dev` only (see the example below).
2. **Match** on hover; the slide shows "Open in *label*" around the matched element.
3. **Open** on click: the host reads the file. A file it may not read shows an error in the window and `mount` is not
   called.
4. **Mount** with the container, the file contents and an `AbortSignal`. Throwing or rejecting shows the error in the
   window.
5. **Edit:** call `setDirty(true)` while the editor differs from the file; the host shows "unsaved changes" and asks
   before Close discards them.
6. **Save:** the host calls `serialize()` and writes the result. The **Save** button closes the window afterwards;
   Cmd/Ctrl+S and `requestSave()` keep it open. If the file changed on disk since it was opened, the host does not
   write; it offers Overwrite, Keep editing and Discard. After a successful write it calls `saved()`, so the adapter
   can reset its own change tracking.
7. **Close** (after Save, or the **Close** button): the host aborts the signal, calls `destroy()` exactly once (also
   after errors) and removes the container. If anything was saved, the page reloads so the components on the slide
   read the new file.

## Permissions and dev-mode boundaries

- Editing exists in `slidev dev` only. `registerEditorAdapter` does nothing outside development; import the contract
  and your editor lazily inside `if (import.meta.env.DEV)` so a built deck carries neither.
- Edit mode is offered in the play view only, not in presenter, print, export or embedded views, not when the deck
  sets `editor: false`, and not in a browser on another machine (`slidev --remote` viewers do not see the pencil).
- The browser can only ask; the dev server decides. It reads and writes a file only when all of these hold:
  - the request comes from the machine that runs `slidev`, addressed as `localhost`, `127.0.0.1`, `[::1]` or a
    `*.localhost` name, from a page of the deck itself (`slidev --remote` viewers cannot write);
  - the file's extension was allowed by an installed editor addon (`allowEditableAssets`);
  - the file already exists, inside the deck's `public/` folder or a folder the deck maps (see
    [Asset folders](#asset-folders)), not in `node_modules`, not behind a symlink that leaves the deck;
  - it is at most 10 MB of UTF-8 text.
- An adapter never writes files itself; it returns the contents from `serialize()`.

Allow your file types from your addon's `setup/vite-plugins.ts`:

```ts
import type { ResolvedSlidevOptions } from '@slidev/types'
import { allowEditableAssets } from 'slidev-addon-editor/server'

export default (options: ResolvedSlidevOptions) => (options.mode === 'dev' ? [allowEditableAssets('acme-chart', ['.chart.json'])] : [])
```

## Asset folders

Files in `public/` work without configuration. A deck that serves files from other folders tells the editors which
file a URL is, in its headmatter:

```yaml
editorAddon:
  assets:
    - url: /resources/:chapter/*
      file: chapter/:chapter/resources/*
```

`:name` matches one path segment, a trailing `*` the rest. `file` is relative to the deck's folder. `url` is the path
without the deck's `base`: with `base: /talk/`, a file served at `/talk/resources/a/x.svg` matches
`url: /resources/:chapter/*`. A relative prop (`resources/x.bpmn`) is resolved against the base, not against the
Markdown file it is written in.

## Errors

| Situation | What the person sees |
|---|---|
| `match` throws | Nothing; a warning in the browser console |
| The file type is not allowed, or the file is outside the allowed folders | The window opens with the reason |
| `mount` throws | The window shows "*label* could not open the file: …" |
| `serialize` throws | A notification; the editor stays open with its changes |
| The file changed on disk | A bar in the window: Overwrite with my version · Keep editing · Discard my changes |
| `destroy` throws | A warning in the console; the window closes anyway |
| The dev server is not running | "The dev server did not answer" |

## Versioning

`contractVersion` is `1`. The host refuses an adapter written for another version with an error in the console, so a
mismatch never half-works. Additions that old adapters can ignore (a new optional hook such as `saved`) keep the
version; a change an existing adapter would have to follow raises it. The host package's own version follows semver
independently.

## Minimal example: a third-party editor

[`examples/text-file-editor`](../examples/text-file-editor) is a complete addon in four files: a `<TextFile src>`
component that shows a text file, and a textarea editor for it.

`src/textFileAdapter.ts`:

```ts
import { defineEditorAdapter, EDITOR_CONTRACT_VERSION } from 'slidev-addon-editor/contract'

export const textFileAdapter = defineEditorAdapter({
  contractVersion: EDITOR_CONTRACT_VERSION,
  id: 'text-file',
  label: 'Text editor',
  match: (candidate) =>
    candidate.componentName === 'TextFile' && typeof candidate.props.src === 'string' ? { url: candidate.props.src } : null,
  mount({ container, asset, setDirty }) {
    const textarea = document.createElement('textarea')
    textarea.value = asset.content
    textarea.addEventListener('input', () => setDirty(textarea.value !== asset.content))
    container.append(textarea)
    return { serialize: () => textarea.value, destroy: () => textarea.remove() }
  },
})
```

`setup/main.ts`:

```ts
import { defineAppSetup } from '@slidev/types'

export default defineAppSetup(async () => {
  if (!import.meta.env.DEV) return
  const [{ registerEditorAdapter }, { textFileAdapter }] = await Promise.all([
    import('slidev-addon-editor/contract'),
    import('../src/textFileAdapter.ts'),
  ])
  registerEditorAdapter(textFileAdapter)
})
```

`setup/vite-plugins.ts` allows `.txt` as shown above, and `package.json` declares the addon and pulls in the host:

```json
{
  "name": "slidev-addon-text-file-editor",
  "keywords": ["slidev-addon"],
  "slidev": { "addons": ["slidev-addon-editor"] },
  "peerDependencies": { "slidev-addon-editor": "^0.1.0" }
}
```

A full-size example is [`src/editors/diagram-js`](../packages/editor/src/editors/diagram-js): five adapters that open the
modelers of slidev-addon-diagram-js and use the `candidate` in `mount` to pass a component's `engine` on.

A deck then lists `slidev-addon-text-file-editor` under `addons:`. The demo deck does, and the end-to-end test
`third-party adapter` opens, edits, saves and reloads such a file.
