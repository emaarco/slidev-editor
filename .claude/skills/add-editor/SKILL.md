---
name: add-editor
description: Add a built-in editor for another file type or component to src/editors, through the public contract. Use when slidev-addon-editor should open something new on a slide in its own editor.
---

# Add an editor

Read [docs/editor-contract.md](../../../docs/editor-contract.md) first. `packages/editor/src/editors/bpmn` is the
smallest complete example.

1. **Matching test, red.** `packages/editor/test/editors/<name>Adapter.test.ts`: the candidates the editor claims, and
   those it leaves alone (other components, plain elements, a missing file prop).
2. **Adapter.** `packages/editor/src/editors/<name>/<name>Adapter.ts`. `match` runs on every pointer move, so it only
   reads props. `mount` loads the editor library with a dynamic `import()`. Priority stays 0 unless the editor takes a
   component over from another one. Done when the test is green.
3. **File types.** `packages/editor/src/editors/<name>/server.ts` with `allowEditableAssets`.
4. **Register** in `packages/editor/setup/main.ts` (behind `import.meta.env.DEV`) and `setup/vite-plugins.ts`. A
   CommonJS library also goes into `optimizeDeps.include` in `packages/editor/vite.config.ts`.
5. **Keep it out of builds.** Add a marker string of the library to `FORBIDDEN` in `scripts/check-build-clean.mjs`.
6. **End to end.** Put a sample file into `examples/demo/public`, show it on a new last slide of the demo deck (the
   tests address slides by number), register it in `e2e/deckFiles.ts` and test open, change, save and the file on disk.
7. **Docs.** Name the editor in `README.md` and `docs/architecture.md`.
8. **Verify:** `npm run check`, `npm run test:e2e`, then the `try-in-deck` skill, because a new dependency is what the
   workspace hides.
