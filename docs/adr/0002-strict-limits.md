# 0002 — Strict limits instead of review comments

- **Status:** Accepted
- **Date:** 2026-12-22

## Context

Much of this code is written by AI agents. An agent asked for a change tends to make the function it touches longer
and deeper, and when a rule turns red it tends to weaken the rule. A review notices this late.

## Decision

The build fails on any finding; there are no warnings. A function has at most complexity 10, nesting depth 3, three
parameters and 60 lines. Production code has no `!`, no mutable state on module level, no open fields, no utility
modules and no `export *` (`tooling/oxlint-plugin-encapsulation.mjs`). Disable comments fail a test.

A finding is fixed in the code. A limit changes only by decision, in a pull request of its own: Claude Code asks before
it edits a guardrail file, and CI points out every changed one.

`typescript/no-unsafe-type-assertion` is off: it fires where types end, at JSON, the DOM and Vue's internals. Tests may
use `!`, state on module level and long functions.

## Consequences

- **Positive:** a function stays readable at a glance, and an agent gets that feedback before a review.
- **Negative / trade-offs:** now and then a function that reads well is split to satisfy a limit.
