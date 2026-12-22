const SRC = '^packages/editor/src'

module.exports = {
  forbidden: [
    {
      name: 'no-cycles',
      comment: 'Modules form no cycle. A type stand-in under types/ may refer back to the module it types.',
      severity: 'error',
      from: {},
      to: { circular: true, viaOnly: { pathNot: '^types/' } },
    },
    {
      name: 'shared-is-independent',
      comment: 'shared/ is the plain contract between browser and dev server; it imports nothing of either.',
      severity: 'error',
      from: { path: `${SRC}/shared/` },
      to: { path: '^packages/', pathNot: ['/node_modules/', `${SRC}/shared/`] },
    },
    {
      name: 'server-without-browser-code',
      comment: 'The dev server knows only shared/, never the client, the contract or an editor.',
      severity: 'error',
      from: { path: `${SRC}/server/` },
      to: { path: `${SRC}/(client|contract|editors)/` },
    },
    {
      name: 'browser-without-server-code',
      comment: 'The browser reaches the dev server over HTTP (client/api), never by an import.',
      severity: 'error',
      from: { path: `${SRC}/(client|contract)/` },
      to: { path: `${SRC}/server/` },
    },
    {
      name: 'core-knows-no-editor',
      comment: 'The core finds editors through its registry; only setup/ names the built-in ones.',
      severity: 'error',
      from: { path: `${SRC}/(client|contract|server|shared)/` },
      to: { path: `${SRC}/editors/` },
    },
    {
      name: 'client-leaves-stay-inside',
      comment: 'api, dom, registry, slidev and notifications know nothing of text, editors or ui.',
      severity: 'error',
      from: { path: `${SRC}/client/(api|dom|registry|slidev|notifications)/` },
      to: { path: `${SRC}/client/(text|editors|ui)/` },
    },
    {
      name: 'client-sessions-without-ui',
      comment: 'The text and editor sessions run without the UI and without each other.',
      severity: 'error',
      from: { path: `${SRC}/client/(text|editors)/` },
      to: { path: `${SRC}/client/(text|editors|ui)/`, pathNot: `${SRC}/client/$1/` },
    },
    {
      name: 'editor-uses-the-contract',
      comment: 'Browser code of a built-in editor uses the core like a third-party addon: only its contract.',
      severity: 'error',
      from: { path: `${SRC}/editors/([^/]+)/`, pathNot: '/server\\.ts$' },
      to: { path: '^packages/', pathNot: ['/node_modules/', `${SRC}/editors/$1/`, `${SRC}/contract/index\\.ts$`] },
    },
    {
      name: 'editor-server-uses-the-server-api',
      comment: "An editor's server.ts uses the core like a third-party addon: only its server API.",
      severity: 'error',
      from: { path: `${SRC}/editors/([^/]+)/server\\.ts$` },
      to: { path: '^packages/', pathNot: ['/node_modules/', `${SRC}/editors/$1/`, `${SRC}/server/index\\.ts$`] },
    },
    {
      name: 'editor-imports-the-package-by-name',
      comment: "Editors import 'slidev-addon-editor/…', so a folder can move into its own package unchanged.",
      severity: 'error',
      from: { path: `${SRC}/editors/` },
      to: { path: `${SRC}/(contract|server)/`, dependencyTypes: ['local'] },
    },
    {
      name: 'no-tests-in-production-code',
      comment: 'Production code imports no test.',
      severity: 'error',
      from: { path: '^packages/', pathNot: '^packages/[^/]+/test/' },
      to: { path: ['/test/', '\\.(test|spec)\\.ts$', '^e2e/'], pathNot: 'node_modules' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsConfig: { fileName: 'tsconfig.json' },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
    },
  },
}
