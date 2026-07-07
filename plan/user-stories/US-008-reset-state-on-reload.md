# US-008: Reset active transfer state on reload

**Status:** in-review
**Labels:** `user-story`, `epic: foundation`, `priority: must`, `area: core`
**Epic:** EPIC-02
**Depends on:** US-005
**Blocks:** —

## Story

As a **user**, I want reloading the app to reset active transfer state, so that no
payload or partial transfer lingers unexpectedly.

## Context

Active transfer state must be in memory only. Reloading the site or PWA must reset
active sender and receiver transfer state. No payload persists unless the user
explicitly copies, saves, or downloads it.

## Acceptance Criteria

```gherkin
Feature: Volatile transfer state

  Scenario: Reload clears state
    Given an active sender or receiver transfer with payload in memory
    When I reload the site or restart the PWA
    Then active transfer state is reset
    And no payload data was written to persistent storage

  Scenario: No transfer history retained
    Given a completed transfer
    When I reopen the app
    Then no transfer history is retained by default
```

## References

- PRD: _Transfer State and Persistence_, _Security, Privacy, and Safety
  Requirements_.
- arc42: `04_solution_strategy.adoc` (Pure Volatile Storage Lifecycle).

## Analysis (2026-07-07 15:10)

**Approach.** `createAppState()` (US-006) already holds `mode` and
`transferActive` in a plain local variable, re-created from scratch every
time `main.ts` runs — i.e. on every page load and PWA reload/restart. There
is no code path anywhere in `src/app/` that reads from or writes to
`localStorage`, `sessionStorage`, `indexedDB`, or cookies (confirmed by a
workspace-wide search), so VR-17 ("Active state is in memory only") and
both Gherkin scenarios already hold structurally — the browser discarding
the JS heap on reload *is* the reset. US-008's job is therefore to make
that guarantee explicit and regression-proof, not to write new production
code:

1. A Vitest unit test on `createAppState()` that stubs `localStorage` and
   `sessionStorage` with spies and drives every state transition
   (`selectMode`, `setTransferActive`), then asserts none of the storage
   methods were ever called. This pins VR-17 at the unit level so a future
   change can't silently add implicit persistence.
2. A Playwright e2e test that selects a mode, reloads the page, and asserts
   (a) neither Sender nor Receiver is pre-selected afterwards (mirroring
   the existing mode-selection spec's initial-state assertion, but now
   proven *after* a reload rather than only on first load) and (b)
   `localStorage`/`sessionStorage` are empty — proving no transfer history
   or payload data survives a reload.

The PWA's Cache Storage (`sw.js`, US-007) is a separate concern: it caches
static assets/libraries for offline use, never transfer payload or state,
so it does not conflict with VR-17. No `src/docs/` changes are needed;
VR-17 and the arc42 Pure Volatile Storage Lifecycle already describe this
correctly.

**Affected files/modules.**
- `src/app/core/state/index.test.ts` — add the storage-guard unit test.
- `e2e/reset-on-reload.spec.ts` (new) — reload behavior end to end.

**TDD school.** Chicago-school for both: the unit test drives the real
`createAppState()` through its public API and asserts on real (stubbed)
collaborators' call history, no interaction-order mocking needed. The e2e
test exercises the real DOM/browser storage, consistent with the
project's Vitest-for-logic vs. Playwright-for-DOM/browser-API split.

**Edge cases from the Gherkin.**
- *Reload clears state*: covered by the e2e test (mode resets to
  unselected) and the unit test (no storage writes during any transition,
  including while `transferActive` is `true`).
- *No transfer history retained*: covered by asserting empty
  `localStorage`/`sessionStorage` after reload; there is no transfer
  history feature yet to retain (future tickets), so this is a forward
  guard rather than a check against existing history UI.

**Open questions.** None blocking.

