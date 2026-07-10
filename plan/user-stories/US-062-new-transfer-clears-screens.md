# US-062: New Transfer clears Sender and Receiver screens

**Status:** todo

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
