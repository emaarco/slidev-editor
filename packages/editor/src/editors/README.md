# Built-in editors

Each folder is one editor, written against the public contract exactly as a third-party addon would be:

- `<name>Adapter.ts` and the rest run in the browser and import only `slidev-addon-editor/contract`;
- `server.ts` runs in the dev server and imports only `slidev-addon-editor/server`.

No file here imports the core by a relative path, and no editor imports another (`test/editorBoundaries.test.ts`
checks this). Moving a folder into its own addon package therefore needs no code change.
