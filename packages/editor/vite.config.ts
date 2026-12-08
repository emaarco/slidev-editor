// Slidev merges this into the deck's Vite config.
export default {
  // Excalidraw reads `process.env.IS_PREACT` at import time; Vite does not define `process` in the browser.
  define: {
    'process.env.IS_PREACT': JSON.stringify('false'),
  },
  optimizeDeps: {
    // Editors import `slidev-addon-editor/contract`; not pre-bundling the package keeps one copy of its registry.
    exclude: ['slidev-addon-editor'],
    include: ['bpmn-js/lib/Modeler', '@excalidraw/excalidraw', 'react', 'react-dom/client'],
  },
}
