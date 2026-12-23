# Contributing

## Repository layout

| Path | What it is |
|---|---|
| `packages/editor` | The addon (`slidev-addon-editor`): the core and, under `src/editors`, the BPMN, Excalidraw and diagram-js editors |
| `examples/text-file-editor` | The minimal third-party editor from the contract docs |
| `examples/demo` | Demo deck on the Miragon theme; the end-to-end tests run against it |
| `e2e/` | Playwright tests |
| `guardrails/` | Proof that every lint and architecture rule fires, on planted violations in `guardrails/fixtures` |
| `docs/` | Text editing, editor contract, architecture, decisions (`adr/`), survey |
| `AGENTS.md`, `.claude/` | Rules, permissions and skills for AI agents |

How the core and the editors depend on each other: [docs/architecture.md](docs/architecture.md).

## Setup

Node.js 26 (`.nvmrc`; 24 is the minimum the addon needs) and npm. The repository is an npm workspace:

```bash
npm install
npx playwright install chromium   # once, for the end-to-end tests
```

`npm install` also sets up a pre-commit hook that runs oxlint and Prettier on the staged files.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Runs the demo deck at http://localhost:3030 |
| `npm test` | Unit tests (Vitest): source location and rewriting, asset rules, request guard, registry, adapters' matching |
| `npm run test:e2e` | End-to-end tests (Playwright) against `slidev dev` of the demo deck on port 3090 |
| `npm run typecheck` | `vue-tsc` over all packages, examples and tests |
| `npm run lint` | oxlint, and bpmnlint with the strict Miragon rules (`.bpmnlintrc`) on the demo deck's BPMN models |
| `npm run lint:architecture` | dependency-cruiser: which module may import which (`.dependency-cruiser.cjs`) |
| `npm run lint:unused` | knip: no unused file, export or dependency |
| `npm run format` / `npm run format:check` | Prettier |
| `npm run build` | Builds the demo deck and checks that the build contains no edit-mode code |
| `npm run check` | Format check, all lints, typecheck, unit tests and build |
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
  only `slidev-addon-editor/contract` and `slidev-addon-editor/server` (`.dependency-cruiser.cjs`).
- Every lint or architecture rule comes with a fixture that breaks it (`guardrails/`). A finding is fixed in the code: no
  disable comment, no raised limit.
- A change that writes to a user's file is proven at unit level first (`packages/editor/test`).

## Releasing

[release-please](https://github.com/googleapis/release-please) keeps a release PR open on `main` that bumps
`packages/editor` and writes its `CHANGELOG.md` from the Conventional Commits since the last release (`feat` raises the
minor version, everything else the patch version, while the version is below 1.0). Merging the release PR tags the
release (`slidev-addon-editor-v0.2.0`) and publishes it to npm with
[trusted publishing](https://docs.npmjs.com/trusted-publishers) and provenance; no npm token is stored.

The examples pin every dependency to an exact version, `slidev-addon-editor` included. The release PR raises that version
through `extra-files` in `release-please-config.json`: a new example that depends on the addon needs an entry there for
its `package.json` and one for `package-lock.json`.

One-time setup, in this order:

1. **GitHub App:** set the repository variable `RELEASE_PLEASE_APP_CLIENT_ID` and the secret
   `RELEASE_PLEASE_APP_PRIVATE_KEY`. Until then the release workflow skips every job.
2. **A beta by hand:** npm binds a trusted publisher only to a package that exists. Before the first release PR is
   merged, publish a beta from `main`, then undo the version change:

   ```bash
   npm login
   npm pkg set version=0.1.0-beta.0 -w packages/editor
   npm publish -w packages/editor --access public --tag beta
   git restore packages/editor/package.json
   ```

3. **Trusted publisher:** let `release-please.yml` publish the package, without a GitHub environment:

   ```bash
   npm trust github slidev-addon-editor --file release-please.yml --repo emaarco/slidev-editor --allow-publish
   ```

4. **Merge the release PR.** This release and every later one is published from CI.

From **Actions**, **Release** runs by hand too: `dry_run` checks the packaging without releasing, `beta_version`
publishes that version from the selected branch under the `beta` dist-tag.
