# Contributing

## Repository layout

| Path | What it is |
|---|---|
| `packages/editor` | The addon (`slidev-addon-editor`): the core and, under `src/editors`, the BPMN and Excalidraw editors |
| `packages/editor-diagram-js` | `slidev-addon-editor-diagram-js`: editors for slidev-addon-diagram-js' notations, through the contract |
| `examples/text-file-editor` | The minimal third-party editor from the contract docs |
| `examples/demo` | Demo deck on the Miragon theme; the end-to-end tests run against it |
| `e2e/` | Playwright tests |
| `docs/` | Text editing, editor contract, architecture, survey |

How the core and the editors depend on each other: [docs/architecture.md](docs/architecture.md).

## Setup

Node.js 24 (22.12 is the minimum the addon needs) and npm. The repository is an npm workspace:

```bash
npm install
npx playwright install chromium   # once, for the end-to-end tests
```

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Runs the demo deck at http://localhost:3030 |
| `npm test` | Unit tests (Vitest): source location and rewriting, asset rules, request guard, registry, adapters' matching |
| `npm run test:e2e` | End-to-end tests (Playwright) against `slidev dev` of the demo deck on port 3090 |
| `npm run typecheck` | `vue-tsc` over all packages, examples and tests |
| `npm run lint` | oxlint, and bpmnlint with the strict Miragon rules (`.bpmnlintrc`) on the demo deck's BPMN models |
| `npm run format` / `npm run format:check` | Prettier |
| `npm run build` | Builds the demo deck and checks that the build contains no edit-mode code |
| `npm run check` | Format check, lint, typecheck, unit tests and build |
| `npm run record:gifs` | Re-records the README's GIFs (`docs/images/*.gif`) from the running demo deck (`npm run dev` first, or set `DECK_URL`); needs `ffmpeg` |

The end-to-end tests edit the demo deck's real files and restore them after each test. Do not run them while you edit
the demo deck.

## Try a local change in your own deck

Pack the addon and install the file:

```bash
mkdir -p ../tarballs
npm pack -w packages/editor --pack-destination ../tarballs
cd ../my-deck
npm install ../tarballs/slidev-addon-editor-0.1.0.tgz
```

Prefer a packed file over `npm link` or a `file:` link to the folder: a linked addon resolves `vue` from this
repository, and two copies of Vue on one page break the deck.

## Conventions

- Commit messages and pull request titles follow Conventional Commits.
- Every module has one concern and a small public surface. Editors, the built-in ones in `src/editors` included, use
  only `slidev-addon-editor/contract` and `slidev-addon-editor/server` (`test/editorBoundaries.test.ts`).
- A change that writes to a user's file is proven at unit level first (`packages/editor/test`).
