# US-034: Show contextual aiming guidance

**Status:** in-review

**Labels:** `user-story`, `epic: receiver`, `priority: should`, `area: ui`
**Epic:** EPIC-06
**Depends on:** US-031
**Blocks:** —

## Story

As a **receiver**, I want practical guidance while aiming the camera, so that I can
improve a poor decode without guesswork.

## Context

The receiver shows context-relevant guidance such as barcode detected/not
detected, useful decode rate, and practical hints (move closer/farther, hold
steady, reduce glare) when they can be inferred. Detailed decoded sender settings
may show briefly when they change but should not remain prominent.

## Acceptance Criteria

```gherkin
Feature: Aiming guidance

  Scenario: Detection state shown
    Given the camera is aimed
    When frames are or are not detected
    Then a barcode detected / not detected indicator is shown

  Scenario: Practical hints
    Given a low or collapsing decode rate
    When guidance can be inferred
    Then hints such as move closer, hold steady, or reduce glare are shown

  Scenario: Transient setting details
    Given decoded sender settings change
    When they change
    Then they may be shown briefly but do not remain prominent
```

## References

- PRD: _Receiver Guidance_.
- VISION.md: Failure Detection and Recovery.

## Analysis (2026-07-08 10:25)

**Approach:** A pure `receiver/aiming.ts` (`createAimingGuidance`) tracks a
rolling window of the last 10 scan attempts (`recordScanAttempt(found)`,
where `found` is whether `qr-scanner` detected *any* barcode in that
frame, regardless of whether it decoded to one of our compatible frames)
and derives `{barcodeDetected, hint}`. `screen.ts`'s scan loop calls
`recordScanAttempt(true)` on a successful `QrScanner.scanImage` and
`recordScanAttempt(false)` in the catch branch (the common "no barcode in
this frame" case). `ui/aiming-panel.ts` renders the detected/not-detected
indicator and hint, plus a transient sender-settings notice (frame rate,
ECC level from the active header's `fps`/`ecc`) that reappears whenever
those values change and auto-hides after 4 seconds via `setTimeout` — kept
in the presentation layer since it's inherently a timed DOM behavior, the
same category as `sender/ui/broadcast-view.ts`'s own timer loop.

**Practical hints are a documented heuristic, not true image analysis.**
Nothing in this codebase's camera/decode pipeline can distinguish *why* a
scan failed — distance, angle, motion blur, and glare all look identical
from a boolean "was any barcode found" signal, which is all `qr-scanner`
reports. Rather than fabricate a claim of detecting glare specifically,
this ticket infers a hint from the *consistency* of recent detection:
zero recent detections (out of at least 5 samples) suggests the camera
isn't seeing a barcode-shaped region at all (a framing/distance problem),
so the hint mentions moving closer/farther and reducing glare (the PRD's
suggested phrasing); some-but-inconsistent detections (under 50% success)
suggest instability, so the hint says to hold the camera steadier;
consistent detection shows no hint at all. This is a reasonable, testable
reading of the AC's own qualifier ("when they can be inferred"), documented
here rather than left implicit.

**TDD school:** Chicago (classical) for `aiming.ts` — pure state
transitions over a sequence of real `recordScanAttempt` calls, no mocks.
`aiming-panel.ts`'s timed fade is DOM/timer-only presentation, following
AGENTS.md's Vitest-logic/Playwright-DOM split (no jsdom in this project's
`"node"` Vitest env).

**Edge cases from the Gherkin and beyond:**
- No hint is shown until at least 5 samples have accumulated (avoids
  flashing a hint from a single early miss).
- The rolling window (10 samples) means a sustained run of successes after
  a bad start clears the hint, not just dilutes it — verified directly by
  a test that fills the window with failures, then successes.
- Subscribers are only notified when `barcodeDetected`/`hint` actually
  change, not on every recorded attempt, avoiding redundant re-renders.
- The transient settings notice re-triggers its own timer on each change
  (an old pending hide is cleared before scheduling a new one), so rapid
  successive changes don't hide the notice prematurely mid-display.

**Open questions:** None blocking. Full coverage of a real, fluctuating
decode rate (and thus hints actually appearing/disappearing from genuine
camera input) is deferred to EPIC-10's recorded video fixtures (US-054),
consistent with every other EPIC-06 ticket's own notes on this point.
