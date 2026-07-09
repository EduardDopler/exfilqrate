# US-046: Measure and recommend a calibration result

**Status:** in-review

**Labels:** `user-story`, `epic: calibration`, `priority: should`, `area: core`
**Epic:** EPIC-08
**Depends on:** US-045, US-030
**Blocks:** US-047

## Story

As a **calibrator**, I want the receiver to measure decode rate and recommend one
configuration, so that I can pick reliable settings without manual trial and
error.

## Context

The receiver bins frames by embedded parameters, measures correct decode rate and
effective goodput, and produces one prominent recommended preset or settings
tuple plus an optional table of alternatives. Results are display-only.

## Acceptance Criteria

```gherkin
Feature: Calibration measurement

  Scenario: Prominent recommendation
    Given a completed sweep
    When results are computed
    Then one prominent recommended preset or settings tuple is shown
    And an optional detailed table of alternatives is available

  Scenario: Recommend a preset by name
    Given the recommended settings match a preset
    When the recommendation is shown
    Then the preset is recommended by name

  Scenario: Display-only
    Given a recommendation
    When it is shown
    Then the receiver does not automatically configure the sender
```

## References

- PRD: _Calibration Requirements_.
- Use Case: UC-08.

## Analysis (2026-07-09 15:00)

**Approach.** New `calibration/measurement.ts` (`createCalibrationRun()`,
same factory/`getState`/`subscribe` shape as every other coordinator in this
codebase): bins decoded training frames (US-045) by `configIndex` into the
receiver's own independently-computed `buildCalibrationSweep()` (deterministic,
so sender and receiver agree on configuration identity with no back-channel),
deduplicating repeated reads of the same `frameIndex` with a `Set`. Each
configuration's `measuredDecodeRate` is simply
`framesDecoded / FRAMES_PER_CONFIGURATION`; `estimatedThroughputBps` reuses
`core/codec/qr`'s existing `maxOpticalPayloadCapacity(density, ecc)` (DRY,
the same function the sender's settings coordinator already uses) times
frame rate times the measured decode rate — a defensible, documented
goodput estimate (no formula is mandated anywhere in the spec, same
situation US-026 already resolved by picking and documenting one).

`RELIABLE_DECODE_RATE_THRESHOLD = 0.9` is a similarly documented,
spec-unmandated choice (PRD only says "a reliable decode rate"). The
recommendation picks the highest-throughput configuration meeting that
threshold; if it matches a preset (`configuration.presetName !== null`) the
outcome names the preset, otherwise it carries the explicit tuple — this is
also the shared foundation US-049 (no reliable config) builds on directly
(same `computeOutcome`, just a different `recommendation.kind`).

State machine mirrors `supplementary-state-machines.adoc`'s CalibrationRun:
`idle → sweeping → completed | no-reliable-setting`, plus `cancel()` back to
`idle` discarding all partial results (no separate observable `Cancelled`
state needed, since nothing ever observes it before the immediate return to
`idle` with `outcome: null`).

Receiver UI (`receiver/ui/calibration-panel.ts`) requests its own camera
stream only when the Calibrator clicks "Start calibration" — deliberately
NOT tied to Receiver mode's own US-030 camera request, so running a sweep
never competes with an ordinary receive on the same device. Scans with the
same `QrScanner.scanImage` pattern as `receiver/ui/screen.ts`, but feeds the
raw decoded string straight to `run.feedFrame` (no `decodeQrFrame`/Base64
step — training frames are plain ASCII, US-045).

**TDD school.** Chicago: real `encodeTrainingFrame`/`buildCalibrationSweep`
drive `createCalibrationRun` end-to-end in `measurement.test.ts`, no mocks.

**Edge cases from the Gherkin.** Malformed/foreign decoded text is silently
dropped (same convention as a corrupt protocol frame). Recommendation is
display-only — `renderCalibrationPanel` only ever writes text, never touches
sender settings. e2e coverage stays scaffold-only (camera granted, sweep
starts and finishes, "no reliable configuration" reached deterministically
since the fake camera device never streams a real calibration frame) — a
genuine camera-captured sweep is deferred to EPIC-10's US-054, matching
every other receiver ticket's established convention.

**Open questions.** None blocking.

## Follow-up fix (2026-07-09 18:00): share the camera with normal receiving

**Gap found (by the user, post-implementation):** `receiver/ui/screen.ts`
already requests a camera the moment Receiver mode activates (US-030); this
ticket's calibration panel requested a *second*, independent camera stream
the moment a sweep started, without stopping the first. Two concurrent
`getUserMedia` sessions on the same device is wasteful (camera hardware
stays active in the background for the unused feed) and confusing (two
video elements visible at once).

**Fix.** `renderCalibrationPanel` gained an `onActiveChange(active: boolean)`
option, called `true` right before it requests its own camera and `false`
once it releases that stream (sweep finished, or the calibration camera
request itself failed). `receiver/ui/screen.ts` wires this to two new
functions: `pauseReceiving()` (stops the scan interval, stops the media
stream's tracks — actually releasing the hardware, not just hiding the
`<video>` — and hides the video element) and `resumeReceiving()`
(re-requests the camera; since permission is already granted this resolves
immediately with no further prompt). A device is now either receiving
normally or calibrating, never both, with only one active camera session at
any time.

New e2e coverage in `e2e/receiver-calibration.spec.ts` proves the normal
receiving video hides and its status shows "paused" the moment calibration
starts, and both reverse once the sweep finishes. Full suite re-verified
green (349 unit tests, `tsc --noEmit`, prettier, 59 e2e tests).


