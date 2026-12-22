// Slidev merges this into the deck's Vite config.
export default {
  // Excalidraw reads `process.env.IS_PREACT` at import time; Vite does not define `process` in the browser.
  define: {
    'process.env.IS_PREACT': JSON.stringify('false'),
  },
  optimizeDeps: {
    // Editors import `slidev-addon-editor/contract`; not pre-bundling the package keeps one copy of its registry.
    // The diagram-js sources load only when one of their modelers opens, so a deck without that addon must not bundle them.
    exclude: ['slidev-addon-editor', 'slidev-addon-diagram-js'],
    include: ['bpmn-js/lib/Modeler', '@excalidraw/excalidraw', 'react', 'react-dom/client'],
  },
}
