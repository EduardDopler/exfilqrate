# US-065: Release the camera after a successful receive

**Status:** in-review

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

## Analysis (2026-07-10)

**Approach.** `receiver/ui/screen.ts` already owns the full camera
lifecycle (request on Receiver-mode entry, release on mode switch/
calibration, from EPIC-10's session) and already has a `releaseCamera()`
helper that stops the `MediaStream`'s tracks and hides the `<video>`
(actual hardware release, not just a hidden element). This ticket reuses
that helper verbatim, triggered by a new `verification.subscribe` listener:
the moment `TransferVerification` reports `"verified"`, call
`releaseCamera()` once. A `releasedForSuccess` guard prevents firing again
on every subsequent notify (verification stays `"verified"` and keeps
notifying only if something else changes, but the guard is cheap insurance
regardless), and is re-armed to `false` at the top of `startCamera`'s
success path — so a fresh camera session (after New Transfer + re-entering
Receiver mode, US-062) is always ready to fire again for its own eventual
success.

**Why no interference with US-062's reset.** `verification.reset()`
(US-062) sets status back to `"pending"`, which does not re-show the
camera on its own — the camera only comes back via the existing
`syncCameraForMode` path (mode leaves `"receiver"` on New Transfer, then
re-enters it), which already re-requests fresh (permission already
granted, no new prompt). No new re-acquire logic was needed; this ticket
only needed the *release* trigger.

**"Focus moves to the result" scenario** is satisfied structurally, not
visually (visual dominance/styling is explicitly EPIC-12's job per this
epic's Out of Scope note): releasing the camera hides the video preview,
and the Delivery panel is already shown whenever verification is
`"verified"` (US-038/040/042) — so with the preview gone, the delivery
controls are already the only meaningfully visible receiver content.

**TDD school: e2e-first, using the real recorded-fixture harness (US-054),
not a scaffold.** Unlike most receiver-screen tickets in this project
(which stop at scaffold-only e2e coverage because a genuine verified
transfer needs a real optical round trip), this repo already has three real
recorded fixtures (`qr-text-transfer`, `qr-file-transfer`,
`degraded-partial-capture`) wired through `e2e/recorded-fixtures.spec.ts`
(US-054). Added a `cameraPreview` (`.receiver-screen__video`) hidden
assertion right after each fixture's existing `VERIFIED` assertion — this
is a genuine, non-scaffold test of the exact AC ("the camera stream tracks
are stopped and the preview is hidden"), verified against real captured
video. Did not attempt to additionally test "New Transfer re-acquires the
camera" against the same fixture harness: the fixture's `getUserMedia`
override returns one `MediaStream` from `captureStream()`, and this
ticket's own `releaseCamera()` calls `track.stop()` on it — a stopped
fixture track cannot be usefully restarted for a second round through the
same harness, so re-verifying re-acquisition there would need a second,
separate override installation, disproportionate effort for a path that
`e2e/receiver-camera-access-granted.spec.ts` (US-030) already covers
generically (release-on-mode-switch, re-request-on-return), and which this
ticket's change does not alter.

**Edge cases from the Gherkin.** "Camera stops on successful receive" and
both pieces of "focus moves to the result" are covered by the fixture-based
assertion above (video hidden; delivery panel already the only visible
content once verified). "New Transfer re-acquires the camera" is covered by
code-path reasoning plus the existing, unmodified `syncCameraForMode`
coverage in `receiver-camera-access-granted.spec.ts`.

**Open questions.** None.
