# US-062: New Transfer clears Sender and Receiver screens

**Status:** in-review

**Labels:** `user-story`, `epic: feedback`, `priority: should`, `type: bug`, `area: ui`
**Epic:** EPIC-11
**Depends on:** US-009
**Blocks:** —

## Story

As a **user starting a fresh transfer**, I want New Transfer to clear the
previous payload and result from the screen, so that I never see stale
information from the transfer I just finished.

## Context

`appState.reset()` (US-009) sets the mode to `null` and notifies, but the Sender
and Receiver screens only subscribe to toggle their own visibility (see
`main.ts`). Nothing clears the payload input, the preflight review, the broadcast
view, or the receiver delivery panel. After a successful transfer, choosing New
Transfer therefore leaves the transmitted payload and the received result on
screen, and they reappear when the mode is re-entered.

This is a gap in the New Transfer reset (US-009). Both screens must observe the
reset and clear their internal DOM and controller state, returning to a fresh,
ready-to-start state.

## Acceptance Criteria

```gherkin
Feature: New Transfer clears screen content

  Scenario: Sender screen clears on New Transfer
    Given a completed or in-progress send with a payload, review, and broadcast
      showing
    When I choose New Transfer
    Then the payload input, review, and broadcast view are cleared to a fresh
      state

  Scenario: Receiver screen clears on New Transfer
    Given a successful receive with the delivered text or file showing
    When I choose New Transfer
    Then the delivery panel, progress, and detection state are cleared to a fresh
      state

  Scenario: Re-entering a mode shows no stale content
    Given I chose New Transfer
    When I re-enter Sender or Receiver mode
    Then no payload, review, result, or progress from the previous transfer is
      shown
```

## References

- PRD: _New Transfer_, _Reset Behaviour_.
- System Use Cases: SI-4.
- Use Cases: UC-03, UC-05.
- Related: US-009 (New Transfer reset), US-008 (reset on reload).

## Analysis (2026-07-10)

**Approach.** Rather than tearing down and recreating each screen's DOM and
controller graph, gave the existing per-transfer controllers an additive
`reset()` method that returns them to their initial state and notifies —
their already-wired panels re-render automatically from that notification,
so no panel/DOM code needed to change at all. Both screens now take
`appState` (the sender screen didn't before this ticket) and subscribe to
it; when a snapshot's `mode` becomes `null` (the only way `appState.reset()`
ever leaves it, and only when there is something to actually clear, per its
own existing guard), each screen clears its own state.

**Sender** (`sender/ui/screen.ts`'s new `resetScreen()`): stops any
broadcast (`broadcastView.stop()`, which already resets the frame image,
the US-026 hint, and US-061's progress gauge), clears the payload input (a
new `PayloadInput.clear()` that empties both the textarea and file input
and reports the empty state through the existing `onChange` hook — so
US-060's live summary clears itself for free, no separate call needed),
cancels any pending "begin broadcast once hashed" subscription, clears the
preflight review region, and clears the status text. `previousTransferId`
is also cleared to `undefined`: New Transfer starts a brand-new session,
not a Stop-then-restart (US-025's own guarantee is scoped to consecutive
restarts without an intervening New Transfer).

**Receiver** (`receiver/ui/screen.ts`'s new `resetReceiverState()`): calls
`reset()` on `collection` (US-032), `verification` (US-042), and
`protocolCompatibility` (US-051) — the three controllers that own
per-transfer state. `progress`/`progress-grid`/`partial-text`/`conflict`/
`delivery`/`compatibility` panels all already re-render purely from these
three controllers' subscriptions, so clearing them is sufficient; no panel
needed a direct reset call. `aiming` guidance is deliberately NOT reset —
it tracks live camera-aiming quality (barcode visible or not, recently),
which is not "stale transfer content" and remains meaningful across a New
Transfer.

**Gotcha caught during implementation**: `TransferVerification`'s
`started` flag is a one-shot latch (by design, so a completed transfer is
only ever hashed once) — simply resetting `collection` back to `"waiting"`
notifies `verification`'s existing subscription, but its `handleCollectionState`
guard (`collectionState.status !== "complete"`) returns early without
touching `started`, so a stale `"verified"`/`"failed"` result would
otherwise linger forever and never re-arm. Fixed by giving
`TransferVerification` its own explicit `reset()` (un-latches `started`,
returns to `"pending"`), called alongside `collection.reset()` rather than
relying on the subscription alone. Verified with a dedicated unit test that
drives a full transfer to `"verified"`, resets both, then feeds a *second*,
different transfer through the same instances end-to-end to prove it
re-verifies rather than staying latched.

**TDD school: Chicago.** Added `reset()`-focused `describe` blocks to the
existing `collection.test.ts`/`verification.test.ts`/`compatibility.test.ts`
files, reusing each file's own real-frame fixture builders — no mocks,
same convention as every other receiver-logic test in this codebase.

**Edge cases from the Gherkin.** "Sender screen clears" and "Receiver
screen clears" are unit-tested per controller and e2e-tested
(`e2e/new-transfer-clears-screens.spec.ts`): payload text/summary/review
clear and a live broadcast stops; the receiver's Delivery region stays
hidden/reset after a New Transfer (a genuine verified-then-cleared round
trip needs a real optical capture, out of scope here per the established
EPIC-06/07/10 convention — covered at the logic level instead by the new
`reset()` unit tests). "Re-entering a mode shows no stale content" is
covered by the same e2e spec re-entering Sender/Receiver mode after New
Transfer and asserting a fresh state.

**Open questions.** None.
