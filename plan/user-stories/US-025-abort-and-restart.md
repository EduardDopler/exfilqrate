# US-025: Abort and restart under a new transfer ID

**Status:** done

**Labels:** `user-story`, `epic: sender`, `priority: must`, `area: core`
**Epic:** EPIC-05
**Depends on:** US-024
**Blocks:** US-037

## Story

As a **sender**, I want aborting and restarting to issue a new transfer ID, so
that the receiver can cleanly discard stale partial data when I change settings.

## Context

Aborting and restarting a transfer must issue a new transfer ID. A restart lets
the receiver cleanly abandon prior partial data.

## Acceptance Criteria

```gherkin
Feature: Abort and restart

  Scenario: Restart issues a new transfer ID
    Given a transfer is streaming with transfer ID A
    When I abort and start again
    Then streaming stops for A
    And a new transfer with a different transfer ID B begins

  Scenario: Restart after lowering speed
    Given the receiver reported trouble
    When I lower the frame rate and restart
    Then the new stream uses the new settings and a new transfer ID
```

## References

- PRD: _Sender Transmission Behavior_.
- Use Case: UC-03.
- arc42: `05_building_block_view.adoc` (State Coordinator).

## Analysis (2026-07-08 08:05)

**Approach:** UC-03's main scenario (steps 1-7) treats abort and restart as
two separate, deliberate actions — "the Sender aborts", then later "the
Sender starts the new transfer" — matching the sender screen's existing
"Start transfer" / "Stop transfer" toggle (US-024) exactly: Stop already
halts the broadcast loop (`broadcastView.stop()`), so this ticket's only real
gap was guaranteeing the *next* Start draws a genuinely different transfer
ID, not just an overwhelmingly-likely-different one. `generateTransferId`
(US-044) already supported this via an optional `previousId` re-roll-on-
collision guard; it just wasn't being threaded through. Added an optional
`previousTransferId` parameter to `createPayloadReview` (US-021) and had
`sender/ui/screen.ts` remember the last-issued transfer ID across
Stop/Start cycles, passing it into every subsequent review.

**Affected files:** `src/app/sender/review.ts` (+ test) — `createPayloadReview`
gained the optional parameter. `src/app/sender/ui/screen.ts` — tracks
`previousTransferId` in the screen's closure state. New
`e2e/sender-abort-restart.spec.ts` covering both Gherkin scenarios at the DOM
level (this is inherently a multi-step DOM interaction, so Playwright is the
right layer per AGENTS.md, on top of the Vitest-level ID-distinctness
guarantee already covered by `review.test.ts`).

### Superseding note (2026-07-15)

`sender/review.ts` was removed (US-021's superseding note) and its
`previousTransferId`-accepting method moved to `sender/summary.ts`'s
`beginTransfer(previousTransferId?)`. `sender/ui/screen.ts` still tracks
`previousTransferId` across Stop/Start exactly as described above; only the
controller it is passed into changed. The distinctness guarantee itself
(`generateTransferId`, US-044) is untouched.

**TDD school:** Chicago for the `review.ts` addition (real `generateTransferId`,
asserting the resulting IDs actually differ). Playwright for the full
Stop→adjust→Start restart flow, since it is fundamentally about DOM state
(button toggling, live settings re-read) rather than pure logic.

**Edge cases from the Gherkin:** "Restart after lowering speed" needed no
new wiring at all — `broadcastView.start()` already reads
`settings.getState()` fresh at the moment Start is pressed (US-024), so a
settings change before the next Start automatically takes effect on
restart; the e2e test pins this by selecting a different preset between Stop
and Start and confirming the stream still renders successfully afterwards.
The "payload unchanged, only settings change" extension (UC-03 3a) needed no
special-casing either: every Start click builds a brand new review
regardless of whether the payload text/file actually changed.

**Explicitly out of scope:** UC-03's "pause" extension (1a, same ID kept) —
no pause control exists yet, only Stop (abort); "New Transfer" clearing all
state outright (6a) is US-009's existing, separate `AppState.reset()`, not
touched here.

**Open questions:** None.
