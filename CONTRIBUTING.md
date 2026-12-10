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
| `npm run record:gifs` | Re-records the README's GIF (`docs/images/editing.gif`) from the running demo deck (`npm run dev` first, or set `DECK_URL`); needs `ffmpeg` |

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
repository, and two copies of Vue on one page break the deck. Packing runs `scripts/package-readme.mjs`, which copies
the README and LICENSE into the package with links that work on npmjs.com.

## Conventions

- Commit messages and pull request titles follow Conventional Commits.
- Every module has one concern and a small public surface. Editors, the built-in ones in `src/editors` included, use
  only `slidev-addon-editor/contract` and `slidev-addon-editor/server` (`test/editorBoundaries.test.ts`).
- A change that writes to a user's file is proven at unit level first (`packages/editor/test`).

## Releasing

[release-please](https://github.com/googleapis/release-please) keeps a release PR open on `main` that bumps
the packages under `packages/` and writes their `CHANGELOG.md` from the Conventional Commits since the last release (`feat` raises
the minor version, everything else the patch version, while the version is below 1.0). Merging the release PR tags each
released package (`slidev-addon-editor-v0.2.0`) and publishes it to npm with
[trusted publishing](https://docs.npmjs.com/trusted-publishers) and provenance; no npm token is stored.

One-time setup:

1. **GitHub App:** set the repository variable `RELEASE_PLEASE_APP_CLIENT_ID` and the secret
   `RELEASE_PLEASE_APP_PRIVATE_KEY`. Until then the release workflow skips every job.
2. **First version by hand:** npm binds a trusted publisher only to a package that exists. After the first release PR
   is merged, check out its tags and run `npm publish -w packages/editor --access public`, then the same for
   `packages/editor-diagram-js`.
3. **Trusted publisher:** on npmjs.com, in each package's settings, add a GitHub Actions trusted publisher:
   repository `emaarco/slidev-editor`, workflow `release-please.yml`, no environment. Every later release publishes
   from CI.

From **Actions**, **Release** runs by hand too: `dry_run` checks the packaging without releasing,
`beta_package` with `beta_version` publishes one package from the selected branch under the `beta` dist-tag.
