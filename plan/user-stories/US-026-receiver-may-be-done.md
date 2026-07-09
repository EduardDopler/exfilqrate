# US-026: Signal that the receiver may be done

**Status:** in-review

**Labels:** `user-story`, `epic: sender`, `priority: should`, `area: ui`
**Epic:** EPIC-05
**Depends on:** US-024, US-033
**Blocks:** —

## Story

As a **sender**, I want an unobtrusive hint after the estimated finish time, so
that I know when I might stop without assuming success.

## Context

About 20% after the estimated finish time, the sender shows an unobtrusive message
that the receiver may be done, clearly stating only the receiver can confirm
completion.

## Acceptance Criteria

```gherkin
Feature: Receiver-may-be-done hint

  Scenario: Hint appears after the estimate
    Given a transfer with a theoretical preflight estimate
    When about 20% more than the estimated finish time has elapsed
    Then an unobtrusive message appears that the receiver may be done

  Scenario: No false confirmation
    Given the hint is shown
    When I read it
    Then it clearly states that only the receiver can confirm successful completion
```

## References

- PRD: _Sender Transmission Behavior_.

## Analysis (2026-07-09 00:00)

**Dependencies now satisfied**: US-024 (Broadcast the barcode stream) and
US-033 (Progress and ETA, EPIC-06) are both `done`. This was the last
remaining child of EPIC-05, previously blocked because US-033 hadn't landed.

**Scope**: purely sender-side. Nothing in the codebase yet computes a
"theoretical preflight estimate" (PRD _Progress and ETA_: "Sender-side
preflight estimates may be theoretical, based on selected settings" — as
opposed to the receiver's *observed* decode-rate estimate, US-033). This
ticket introduces that estimate solely to time the hint; it does not add a
visible sender-side ETA/countdown display (no ticket asks for that — the
Gherkin only requires the hint to appear at the right time with the right
wording, not a running countdown UI).

**Chosen model** (no formula is specified anywhere in the specs — PRD
explicitly leaves it "theoretical, based on selected settings" — so a
reasonable one was picked and documented in code):
`estimateTransferSeconds(payloadByteSize, settings)` = derive the source
symbol count from the derived chunk size (US-057), add the settings'
`redundancyTarget` margin to model "enough repair symbols for a typical
recovery", add the interleaved header-frame count implied by
`headerRepeatInterval` (US-014 semantics), then divide total frames by
`frameRate`. This reuses only values already in `SenderSettingsParameters`.

**Hint timing**: PRD/UC-01/VR-15 all say "about 20% after the estimated
finish time" → a `1.2` overrun factor against elapsed streaming time. Once
shown, the hint must not flicker off (matches the `PostEtaHinted` sub-state
in `supplementary-state-machines.adoc`, which stays active while streaming
continues) — modeled as a one-way latch.

**Affected files**:
- New `src/app/sender/estimate.ts` (+ `estimate.test.ts`): pure logic,
  Vitest-only. `estimateTransferSeconds` (pure function) and
  `createReceiverMayBeDoneTracker` (injectable-clock factory, same pattern as
  `receiver/progress.ts`'s `createProgressEstimator` — Chicago-school,
  real objects, fake clock instead of mocks).
- `src/app/sender/ui/broadcast-view.ts`: the only DOM-dependent piece. Owns
  the frame-rate-paced timer already (`renderNext`), so it is the natural
  place to also poll the tracker on each tick and reveal an unobtrusive
  `role="status" aria-live="polite"` hint element once due. Reset (hidden)
  on both `start()` (new tracker per transfer) and `stop()`.
- `e2e/sender-receiver-may-be-done.spec.ts` (new): DOM-level coverage only,
  per the established EPIC-05/06 convention that logic is Vitest-tested and
  Playwright only proves the DOM wiring. Uses a tiny payload so the
  (Balanced-preset) theoretical estimate is sub-second, keeping the e2e run
  fast.

**TDD school**: Chicago (state-based) for `estimate.ts` — no collaborators
worth mocking; a fake `now()` closure is enough to drive the tracker
deterministically, matching the existing `receiver/progress.test.ts`
convention.

**Edge cases from the Gherkin**:
- Hint must not appear before 20% overrun (`update()` returns `false` until
  the threshold).
- Hint text must explicitly state only the receiver can confirm completion
  (asserted in both the Vitest hint-text constant and the e2e test).
- Stopping and restarting a transfer must not leave a stale hint visible for
  the new transfer (covered by resetting `hint.hidden = true` in both
  `start()` and `stop()`).

**Open questions**: none blocking — the estimate formula is a reasonable,
documented choice per the PRD's explicit "may be theoretical" allowance, not
a normative wire-format decision.
