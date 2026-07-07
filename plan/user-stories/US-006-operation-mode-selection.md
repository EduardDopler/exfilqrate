# US-006: Select Sender or Receiver operation mode

**Status:** in-review

**Labels:** `user-story`, `epic: foundation`, `priority: must`, `area: ui`
**Epic:** EPIC-02
**Depends on:** US-005
**Blocks:** US-019, US-030

## Story

As a **user**, I want to choose Sender or Receiver mode, so that the app shows me
the right controls for what I am doing.

## Context

The app must let the user choose Sender or Receiver mode, and mode switching must
be clear and reversible before a transfer starts.

## Acceptance Criteria

```gherkin
Feature: Operation mode selection

  Scenario: Choose a mode
    Given the app has loaded
    When I open it
    Then I can choose Sender mode or Receiver mode

  Scenario: Switch mode before a transfer
    Given no transfer has started
    When I switch between Sender and Receiver
    Then the switch is clear and reversible

  Scenario: Mode is committed during a transfer
    Given a transfer is active
    When I look for the mode switch
    Then switching is not offered until the transfer ends or is reset
```

## References

- PRD: _Operation Mode Selection_.
- Actor-Goal List: Choose Sender mode / Receiver subfunctions.

## Analysis (2026-07-07 12:30)

**Eligibility note:** US-005 is still `in-review` (awaiting the user's
approval before it is marked `done`), but its scaffolding already lives on
this same `epic/02-application-shell-and-pwa` branch, which is checked out.
Re-branching from `main` would lose the toolchain entirely and make TDD
impossible, so this ticket proceeds on the existing epic branch rather than
waiting for a merge that only matters for other epics/branches. No other Must
ticket is genuinely eligible right now: US-007/US-008/US-009 depend on the
same in-progress branch, and jumping ahead to US-011/US-012 (EPIC-03) would
abandon the branch mid-epic, which contradicts "never work on more than one
epic's branch at a time."

**Approach:** Per arc42 `05_building_block_view.adoc`, mode selection is owned
by two collaborating building blocks: the **State Coordinator**
(`src/app/core/state/`) holds the authoritative `OperationMode` plus a
`transferActive` guard and is the only place that decides whether a mode
switch is allowed; the **UI Rendering Core** (`src/app/ui/`) is a thin,
presentation-only view that subscribes to state changes and renders two
toggle buttons. This keeps logic and presentation separate per AGENTS.md.

**Affected files/modules:**
- `src/app/core/state/index.ts` — `createAppState()` factory: `getState()`,
  `subscribe(listener)`, `selectMode(mode)` (rejected while
  `transferActive`), `setTransferActive(active)`. No mode is selected by
  default.
- `src/app/core/state/index.test.ts` — Vitest logic tests (Chicago school:
  plain state object, no mocks/doubles needed since there is no collaborator
  to isolate from).
- `src/app/ui/index.ts` — `renderModeSelector(container, appState)`: renders
  a `Sender`/`Receiver` `<button>` pair with `aria-pressed` reflecting the
  selected mode and `disabled` reflecting `transferActive`; wires clicks to
  `appState.selectMode`.
- `src/app/main.ts` — creates one shared `AppState` and mounts
  `renderModeSelector` into the app shell alongside the existing heading.
- `e2e/mode-selection.spec.ts` — Playwright coverage of the two DOM-visible
  scenarios (choosing a mode, switching reversibly before a transfer).

**TDD school:** Chicago/state-based throughout. The state coordinator is a
pure, dependency-free module (unit-testable with Vitest per AGENTS.md "logic
tests only"); the DOM wiring is verified end-to-end with Playwright per
AGENTS.md, rather than reaching for `jsdom` in Vitest.

**Edge cases from the Gherkin:**
1. *Choose a mode* — on load, no mode is pre-selected; both options are
   presented and selectable. Covered by Playwright.
2. *Switch mode before a transfer* — switching is unlimited and reversible
   while `transferActive` is false. Covered by Playwright (switch back and
   forth) and Vitest (state never gets "stuck").
3. *Mode committed during a transfer* — `selectMode` returns `false` and
   leaves `mode` unchanged whenever `transferActive` is true; the UI disables
   both buttons in that case. Covered by Vitest at the state layer. There is
   no way to reach an active-transfer state from the UI yet (broadcasting and
   receive-detection land in US-024/US-031), so the UI-disabled-during-transfer
   behavior itself cannot be exercised end-to-end until then. Revisit with an
   e2e assertion once a real transfer can be started.

**Open questions:** None blocking.
