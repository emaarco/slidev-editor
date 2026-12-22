---
name: try-in-deck
description: Pack slidev-addon-editor, install the file into a real Slidev deck and check it in the browser. Use before a release, after a change to dependencies, package.json or setup/, or to reproduce a bug from a user's deck.
---

# Try the packed addon in a deck

The workspace links the package and hoists every dependency, so a missing file or dependency shows only in a deck that
installs the packed file.

1. **Pack** into a temporary folder: `npm pack -w packages/editor --pack-destination <tmp>`.
2. **Take a throwaway copy of the deck**, never the person's checkout: `git archive HEAD | tar x -C <tmp>/deck`, then
   `git init` and commit there, so `git diff` shows what the editor wrote. Without a deck at hand, make a minimal one
   with `@slidev/cli`, `@slidev/theme-default` and `vue`, and leave slidev-addon-diagram-js out: both cases must work.
3. **Install** the `.tgz` in the copy and list `slidev-addon-editor` under `addons:`. Files outside `public/` need
   `editorAddon.assets` (docs/editor-contract.md, "Asset folders"). A repacked file with the same version needs
   `npm install <file>` again, and `slidev --force` to drop Vite's cache.
4. **Edit in the browser:** turn on edit mode with the pencil, change one text and one diagram, save both. Done when
   `git diff` in the copy shows exactly these two changes and the browser console has no error of the addon.
5. **Build** the copy with `slidev build` and search `dist` for the markers in `scripts/check-build-clean.mjs`. Done
   when none is found.
