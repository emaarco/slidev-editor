# AGENTS.md

`slidev-addon-editor` is a Slidev addon that edits text and diagrams on the slide in `slidev dev` and saves them to the
deck's files. One package is published, `packages/editor`; the rest of the repository tests or shows it.

## How it is built

- The **core** (`src/client`, `src/server`) knows no editor. The **editors** (`src/editors/<name>`) use it like a
  third-party addon, through `slidev-addon-editor/contract` and `/server` only.
- Browser and dev server share `src/shared` and talk over HTTP. Modules, layers and data flow:
  [docs/architecture.md](docs/architecture.md).
- Everything is development-only: nothing of the addon may reach a built deck (`npm run build` checks it).

## Rules

- **Split, never raise.** When a size or complexity limit fires, split the function. The limits, the lint and
  architecture rules, `knip.jsonc`, `tsconfig.json` and `guardrails/` change only when the user decides it, and disable
  comments fail a test ([ADR-0002](docs/adr/0002-strict-limits.md)).
- **Every guardrail proves that it fires.** A new rule comes with a fixture in `guardrails/fixtures` that breaks it
  ([ADR-0003](docs/adr/0003-every-guardrail-proves-that-it-fires.md)).
- **Writing to a user's file is the risky part.** A change in `src/server/text` or `src/server/assets` starts with a
  failing unit test, and a refusal beats a guess: when the source of a text is unclear, nothing is written.
- **The contract is public.** A change to `src/contract` or `src/server/index.ts` updates
  [docs/editor-contract.md](docs/editor-contract.md) in the same commit.
- **Slidev internals stay in `SlidevBridge`,** the internals of slidev-addon-diagram-js in `src/editors/diagram-js`.
- `CHANGELOG.md` and `.release-please-manifest.json` belong to release-please; the PR title (Conventional Commits)
  decides what they say.

## Checks

| When | Command |
|---|---|
| Before every commit | `npm run check` |
| After a change to `src/client`, an editor or the demo deck | `npm run test:e2e` (edits the demo deck's real files and restores them) |
| After a change to dependencies, `package.json` or `setup/` | the `try-in-deck` skill: the workspace hides packaging mistakes |

Everything in English.
