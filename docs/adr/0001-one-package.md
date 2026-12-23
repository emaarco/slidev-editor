# 0001 — One package with every editor

- **Status:** Accepted
- **Date:** 2026-12-22

## Context

The editors for slidev-addon-diagram-js' notations could be an addon of their own next to `slidev-addon-editor`. A deck
that uses diagram-js would then install and list two addons whose versions have to match, and every release would
publish two packages.

## Decision

`slidev-addon-editor` contains every editor. Each editor stays in its own folder under `src/editors` and uses the core
only through the public contract, as a third-party addon does.

## Consequences

- **Positive:** one install, one line in the headmatter, one version and one release.
- **Negative / trade-offs:** a deck that edits only text downloads bpmn-js and Excalidraw too. They load only when an
  editor opens and never reach a built deck. slidev-addon-diagram-js is an optional peer dependency, so only a deck
  that uses it installs it.
- **Neutral:** an editor can still move into its own package without code changes
  ([architecture](../architecture.md#one-package-now-more-later)).
