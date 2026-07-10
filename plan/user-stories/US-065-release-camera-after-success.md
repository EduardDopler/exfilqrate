# US-065: Release the camera after a successful receive

**Status:** todo

**Labels:** `user-story`, `epic: feedback`, `priority: should`, `area: media`
**Epic:** EPIC-11
**Depends on:** US-030, US-042
**Blocks:** —

## Story

As a **receiver whose transfer just succeeded**, I want the camera to turn off,
so that the received-data actions become the focus and the camera indicator, with
its privacy and battery cost, no longer runs needlessly.

## Context

The receiver requests the camera on Receiver-mode entry and already releases it
on mode switch, calibration, and similar transitions (see the established camera
lifecycle in `receiver/ui/screen.ts` and SI-4). Once a transfer reaches
verified/complete, the live preview is no longer needed: the important elements
are the delivery controls (download, copy). Stopping the `MediaStream` tracks
turns off the camera indicator — a privacy and battery win — and hiding the small
preview increases focus on the result.

Starting a New Transfer must re-request the camera as before (permission is
already granted, so no new prompt appears).

## Acceptance Criteria

```gherkin
Feature: Release camera after success

  Scenario: Camera stops on successful receive
    Given a transfer is being received
    When it reaches verified/complete
    Then the camera stream tracks are stopped and the preview is hidden

  Scenario: Focus moves to the result
    Given a transfer has succeeded and the camera has stopped
    When I view the Receiver screen
    Then the delivered text or file and its interaction controls are the
      dominant elements

  Scenario: New Transfer re-acquires the camera
    Given the camera was released after a successful receive
    When I choose New Transfer and return to receiving
    Then the camera is requested again without an additional permission prompt
```

## References

- PRD: _Camera Lifecycle_, _Delivery and Interaction_.
- System Use Cases: SI-4 (`SYS-SI4-005`, `SYS-SI4-006`), SI-3.
- Use Cases: UC-05, UC-06.
- Related: US-030 (camera access), US-042 (verification), US-062 (New Transfer
  reset).
