// Slidev merges this into the deck's Vite config.
export default {
  optimizeDeps: {
    // Editors import `slidev-addon-editor/contract`; not pre-bundling the package keeps one copy of its registry.
    exclude: ['slidev-addon-editor'],
  },
}
