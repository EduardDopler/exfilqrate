# US-009: Clear state with a New Transfer action

**Status:** in-review
**Labels:** `user-story`, `epic: foundation`, `priority: must`, `area: ui`
**Epic:** EPIC-02
**Depends on:** US-008
**Blocks:** —

## Story

As a **user**, I want a New Transfer action, so that I can clear the current
payload and start fresh without reloading.

## Context

A New Transfer action must clear the current payload and transfer state.

## Acceptance Criteria

```gherkin
Feature: New Transfer reset

  Scenario: New Transfer clears everything
    Given a payload and transfer state exist in memory
    When I choose New Transfer
    Then the current payload and transfer state are cleared
    And the app returns to a ready-to-start state
    And nothing was persisted unless I had explicitly copied, saved, or downloaded
```

## References

- PRD: _Transfer State and Persistence_.
- Actor-Goal List: Start a new transfer / reset state.

## Analysis (2026-07-07 15:25)

**Approach.** Give the State Coordinator (`src/app/core/state/`) an explicit
`reset()` action — arc42's building-block view already names "reset
triggers" as one of its responsibilities. `reset()` clears `mode` back to
`null` and `transferActive` back to `false` in one notify, regardless of
whether a transfer is currently active: UC-03's "6a" alternative path says
choosing New Transfer instead of restarting clears the current payload and
transfer state outright (BR-004), so, unlike `selectMode`, it is not gated
by `transferActive`. There is no payload state yet to clear (US-019/US-020
add that later); `reset()` is written so those tickets extend the same
initial-state object rather than adding a second reset path.

A new `renderNewTransferAction()` in `src/app/ui/` renders a "New Transfer"
button next to the mode selector, following the existing
`renderModeSelector` pattern (subscribe, re-render on every state change).
The button is disabled whenever the state is already the ready-to-start
state (`mode === null && !transferActive`) — nothing to clear — and enabled
otherwise, mirroring how mode buttons already use `disabled` rather than
hiding elements. `main.ts` wires it up alongside the mode selector.

No new persistence is introduced, so the third scenario ("nothing was
persisted") continues to hold for the same structural reason as US-008: the
app never writes to `localStorage`/`sessionStorage`/IndexedDB.

**Affected files/modules.**
- `src/app/core/state/index.ts` + `index.test.ts` — add `reset()`.
- `src/app/ui/index.ts` — add `renderNewTransferAction()`.
- `src/app/main.ts` — render the new action.
- `e2e/new-transfer.spec.ts` (new) — end-to-end coverage.

**TDD school.** Chicago-school throughout, consistent with the existing
`core/state` and e2e suites: drive the real `AppState`/DOM through their
public API and assert on the resulting state/DOM, no mocking of
collaborators needed.

**Edge cases from the Gherkin.**
- *New Transfer clears everything*: unit test resets after `selectMode` +
  `setTransferActive(true)`, asserting both fields return to their initial
  values; e2e test selects a mode, clicks New Transfer, and asserts the
  mode buttons are unselected again and the New Transfer button is disabled
  again (ready-to-start).
- *Nothing persisted*: e2e test asserts empty `localStorage`/`sessionStorage`
  after the reset, reusing the same check introduced in US-008.
- Calling `reset()` when already in the ready state is a deliberate no-op
  (no spurious notify), mirroring `setTransferActive`'s existing early-return
  guard.

**Open questions.** None blocking. Future payload-input tickets (US-019/
US-020) will extend `AppStateSnapshot` with payload fields; `reset()` should
be updated then to clear those too, but there is nothing to clear yet.

