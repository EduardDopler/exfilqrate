# US-045: Play the calibration training sequence

**Status:** in-review

**Labels:** `user-story`, `epic: calibration`, `priority: should`, `area: ui`
**Epic:** EPIC-08
**Depends on:** US-002, US-011
**Blocks:** US-046

## Story

As a **calibrator**, I want the sender to play a fixed, self-describing training
sweep, so that the receiver can measure each configuration with no back-channel.

## Context

Calibration is QR-only in v1. The sender plays a fixed pre-scripted training
sequence where every frame embeds its format, density, ECC, and frame index with
known verifiable content. Calibration sweeps presets, frame rates, and ECC levels.

## Acceptance Criteria

```gherkin
Feature: Calibration training sequence

  Scenario: Self-describing sweep
    Given calibration mode on the sender
    When the training sequence plays
    Then each frame embeds its barcode format, density, ECC level, and frame index
    And it carries known content the receiver can verify

  Scenario: Sweep coverage
    Given calibration runs
    When the sweep plays
    Then it covers presets, frame rates, and ECC levels where supported
    And JAB appears as unavailable/future
```

## References

- PRD: _Calibration Requirements_.
- Use Case: UC-08.

## Analysis (2026-07-09 14:00)

**Approach.** Calibration is QR-only (v1) and needs no back-channel: every
training frame must be readable in isolation. Two layers:

- `core/calibration/training-frame.ts` (mode-agnostic, like `core/protocol`):
  a small self-describing text frame — `EXQR-CAL1:<configIndex>:<frameIndex>:
  <totalFrames>:<frameRate>:<eccLevel>:<densityLevel>:<crc32-hex>`. The fixed
  `EXQR-CAL1` marker itself doubles as the "known content the receiver can
  verify" (Gherkin scenario 1); a CRC-32 over the other fields (reusing
  `core/protocol/crc32`, DRY) catches a misread digit even when the marker
  still matches. `decodeTrainingFrame` returns `undefined` (not a throw) for
  anything that fails to parse or fails its CRC, mirroring `decodeQrFrame`/
  `deserializeHeaderFrame`'s established defensive-parse convention.
  Deliberately plain ASCII text, NOT the binary protocol/Base64-transport
  path (US-031) — calibration frames are diagnostic, not fountain-coded
  payload data, so there is nothing to compress or reconstruct, and skipping
  Base64 sidesteps the exact tradeoff US-056 later measures.
- `calibration/sweep.ts` (new top-level peer of `sender/`/`receiver/`,
  imports `PRESET_PARAMETERS`/`PresetName` from `sender/settings`):
  `buildCalibrationSweep()` returns a fixed, deterministic list of
  `CalibrationConfiguration` covering (a) all four presets as-is, satisfying
  "sweep coverage" for presets, and (b) independent ECC-level variants and
  frame-rate variants at Balanced's other dimension held fixed, so the sweep
  also exercises ECC/frame-rate axes the four presets alone do not fully
  cover. `buildTrainingSequence()` expands that into a flat, ordered
  `TrainingFrame[]` (3 frames per configuration — enough to distinguish "read
  none" from "read some" from "read all" without a long fixed sweep).
  **Cross-module dependency note**: `calibration/` importing from
  `sender/settings` (one-directional; `sender/` never imports back) is a
  deliberate, documented exception to the "sender/receiver never import each
  other" convention — presets are canonically defined once in
  `sender/settings.ts`, and both the sender-side player and (later) the
  receiver-side measurement need the exact same preset tuples to agree on
  configuration identity without a back-channel.
- `core/codec/qr` gains `renderQrText(text, options)`, a thin sibling of
  `renderQrFrame` that skips the Base64 transport step (the calibration
  string is already plain ASCII, so wrapping it in Base64 would only waste
  capacity for no reason). DOM-dependent, so Playwright-only, matching
  `renderQrFrame`'s own convention.
- `sender/ui/calibration-panel.ts`: a Start/Stop control that walks
  `buildTrainingSequence()` on a re-armed timer (interval re-armed whenever
  the current frame's `frameRate` changes between configurations), rendering
  each frame via `renderQrText`. Always shows a static "JAB: not supported
  yet" note (same wording as `UnsupportedFormatError`, US-027) — simple
  static text is enough here since this ticket's Gherkin only requires JAB to
  be *shown* as unavailable, not to demonstrate the focus/hover explanation
  interaction US-027 already covers elsewhere.

**TDD school.** Chicago (state-based, real objects): `training-frame.ts` and
`sweep.ts` are pure functions/data, tested by asserting the returned
structures and round-tripping encode→decode, using the real `crc32` — no
mocks needed anywhere in this ticket.

**Edge cases from the Gherkin.** Malformed/corrupted decoded text (wrong
marker, bad CRC, truncated) must yield `undefined`, not throw. JAB must
render as unavailable text even though QR is the only format ever swept.

**Open questions.** None blocking; the exact sweep size (3 frames/config) is
a reasonable, documented choice like US-026's estimate formula — no spec
mandates a number.

## Follow-up fix (2026-07-09 17:00): loop the sequence indefinitely

**Gap found (by the user, post-implementation):** the sender and receiver
start independently — there is no signal telling the sender when a
receiver's own sweep (US-046) begins scanning. The original implementation
played `buildTrainingSequence()` exactly once, then stopped. A receiver
that started even slightly late (or one restarting its own sweep) could
permanently miss whichever configurations had already played, with no way
to ever see them.

**Fix.** `sender/ui/calibration-panel.ts` now loops the whole training
sequence indefinitely — wrapping back to index 0 and incrementing a "lap"
counter shown in the status text — exactly like `broadcast-view.ts`'s real
transfer stream, which also never assumes the receiver is done and never
stops on its own. This guarantees a receiver watching for at least one full
lap sees every configuration, regardless of when it joined.
`calibration/measurement.ts`'s existing per-`frameIndex` dedup (a `Set`)
already handles repeated laps correctly with no changes needed — a
re-observed frame is simply a no-op.

Added `estimateSweepDurationSeconds()` (`calibration/sweep.ts`) so the
receiver UI can tell its operator the minimum time to wait before finishing
a sweep — surfaced as a hint in `receiver/ui/calibration-panel.ts`, shown
only while a sweep is in progress.

New coverage: a sender e2e test polls for the status text to reach "Lap 2",
proving the sequence actually loops rather than stopping after one pass; a
new `estimateSweepDurationSeconds` unit test. Full suite re-verified green
(349 unit tests, `tsc --noEmit`, prettier, 58 e2e tests).

