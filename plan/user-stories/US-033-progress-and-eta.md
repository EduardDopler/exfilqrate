# US-033: Show progress and estimated remaining time

**Status:** in-review

**Labels:** `user-story`, `epic: receiver`, `priority: must`, `area: ui`
**Epic:** EPIC-06
**Depends on:** US-031, US-018
**Blocks:** US-026

## Story

As a **receiver**, I want a progress bar and estimated remaining time, so that I
know how far along the transfer is.

## Context

The receiver shows percentage complete and estimated remaining time, updated from
observed decode rate. It warns if the estimate exceeds one minute. Calibration
data improves estimates when available.

## Acceptance Criteria

```gherkin
Feature: Progress and ETA

  Scenario: Show percentage and ETA
    Given a transfer is being received
    When symbols are collected
    Then percentage complete and an estimated remaining time are shown
    And the estimate updates from the observed decode rate

  Scenario: Warn on long transfers
    Given the estimated remaining time exceeds one minute
    When the estimate is computed
    Then the user is warned before or during transfer

  Scenario: Use calibration when available
    Given a stored calibration result is available
    When the estimate is computed
    Then it uses the calibration data
```

## References

- PRD: _Progress and ETA_.
- System Use Cases: SI-5.

## Analysis (2026-07-08 10:10)

**Approach:** A new pure `receiver/progress.ts` (`createProgressEstimator`)
derives an ETA purely from `fraction` observations over time — no DOM, no
collaborators to mock, so it is directly Vitest-testable with an injected
clock function (`now: () => number`), following the same
dependency-injection pattern already used elsewhere (`checksum.ts`'s tests,
`review.test.ts`'s hash timing). `receiver/collection.ts` (US-032) gained a
`getProgress()` accessor (delegating to the underlying `FountainDecoder`'s
existing `progress()`, US-018) and now notifies subscribers on *every*
accepted data frame, not just its two state transitions, so a progress bar
can track incremental gains. `receiver/ui/progress-panel.ts` renders
percentage and ETA text, plus a `role="alert"` warning line shown once the
estimate exceeds one minute (SYS-SI5-004); `screen.ts` wires it next to the
detection panel, hidden while `"waiting"`.

**"Use calibration when available" (AC scenario 3):** EPIC-08
(Calibration) has not been implemented yet, so there is no calibration
result to read. Rather than block this ticket on an unstarted epic (not a
listed `Depends on:`), `ProgressEstimator.update` accepts an optional
`calibratedRatePerSecond` parameter: when given, the ETA uses it directly
instead of the rate observed so far this transfer. This satisfies the
acceptance criterion's intent (calibration data, once available, takes
precedence over an in-transfer observation) and is unit-tested directly;
wiring an actual calibration store's rate into that parameter is EPIC-08's
job once it exists, not a change to this estimator.

**TDD school:** Chicago (classical) — the estimator is pure and tested via
its real public `update()` behavior over a fake clock; no mocks.

**Edge cases from the Gherkin and beyond:**
- No ETA is shown on the very first progress observation (not enough
  samples yet to derive a rate) — the panel shows "estimating time
  remaining…" instead of a bogus number.
- ETA reaches exactly `0` once `fraction` reaches `1`, with no warning.
- The warning only appears once the estimate exceeds 60 seconds
  (SYS-SI5-004), and disappears again if a later, faster observation drops
  the estimate back under a minute.
- Fractions outside `[0, 1]` are clamped defensively (a decoder progress
  snapshot should never produce these, but the estimator does not trust
  its caller blindly).

**Open questions:** None blocking. US-036 (binary progress grid) will read
the same `TransferCollection.getProgress().origins` array this ticket
already exposed via `FountainDecoder.progress()`; US-026 (receiver may be
done, EPIC-05, currently blocked on this ticket) can now resume once
approved.
