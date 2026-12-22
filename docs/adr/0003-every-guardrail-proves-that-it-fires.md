# 0003 — Every guardrail proves that it fires

- **Status:** Accepted
- **Date:** 2026-12-22

## Context

A guardrail can stop working unnoticed: a path pattern no longer matches after a move, an exception is widened, an
update changes what a rule reports. A rule that never fires looks the same in CI as one that holds.

## Decision

Every rule we configure or write has a planted violation in `guardrails/fixtures`. The tests in `guardrails/` run the
real tool with the real configuration on it and expect exactly this finding. An exception has an `-allowed` fixture
that must stay clean. A further test fails when a configured rule has no fixture.

Rules taken over unchanged from a tool's recommended set need no proof of their own.

## Consequences

- **Positive:** weakening a guardrail, on purpose or not, fails a test and shows in the review.
- **Negative / trade-offs:** every rule costs a fixture file, and the fixtures stay out of the normal checks.
