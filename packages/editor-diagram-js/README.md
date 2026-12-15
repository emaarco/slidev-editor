# slidev-addon-editor-diagram-js

Make the last touches on the diagrams in your deck right on the slide, also on the ones your AI agent wrote. This
addon opens the BPMN, DMN, Wardley Map, Team Topologies and Event Storming diagrams of
[slidev-addon-diagram-js](https://github.com/emaarco/slidev-addon-diagram-js) (2.19) in its own modelers, from the
slide, in `slidev dev`, through [slidev-addon-editor](https://github.com/emaarco/slidev-editor#readme). **Save**
writes the file and the slide shows the change.

```bash
npm install slidev-addon-editor-diagram-js
```

```yaml
addons:
  - slidev-addon-diagram-js
  - slidev-addon-editor-diagram-js
```

It brings `slidev-addon-editor` along. Documentation and issues:
[github.com/emaarco/slidev-editor](https://github.com/emaarco/slidev-editor).
