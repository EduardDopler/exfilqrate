# US-064: Sender and receiver throughput readouts

**Status:** in-review

**Labels:** `user-story`, `epic: feedback`, `priority: could`, `area: ui`
**Epic:** EPIC-11
**Depends on:** US-024, US-033
**Blocks:** —

## Story

As a **user watching a transfer**, I want to see the current byte rate, so that I
can tell how fast data is moving and compare configurations.

## Context

Two distinct rates, honestly labelled:

- **Sender — offered rate.** Approximately `frameRate * symbolSize` bytes per
  second. This is a nominal rate derived from settings, not measured goodput, and
  is not necessarily the rate the receiver can decode; it must be labelled as an
  offered rate.
- **Receiver — decoded goodput.** Successfully-decoded frames times the symbol
  size over elapsed time — the actual throughput reaching reconstruction. This
  complements the receiver ETA (US-033) and the calibration throughput estimate
  (US-046) with a live figure.

## Acceptance Criteria

```gherkin
Feature: Throughput readouts

  Scenario: Sender shows an offered byte rate
    Given a transfer is broadcasting
    When I look at the Sender screen
    Then an offered byte rate is shown, labelled as the rate offered, not the
      rate the receiver can decode

  Scenario: Receiver shows decoded goodput
    Given a transfer is being received
    When frames are decoded over time
    Then a live decoded byte rate is shown, reflecting successfully decoded
      symbols per second

  Scenario: Rates reset between transfers
    Given a rate was shown for a previous transfer
    When a new transfer starts
    Then the displayed rate reflects only the new transfer
```

## References

- PRD: _Progress and ETA_, _Sender Payload Feedback_.
- System Use Cases: SI-2 (calibration throughput), SI-1.
- Use Cases: UC-01, UC-05, UC-06.
- Related: US-033 (progress and ETA), US-046 (calibration measurement).

## Analysis (2026-07-10)

**Approach.** Two independent, honestly-distinct rates, matching the
ticket's own framing:

- **Sender — offered rate** (`sender/throughput.ts`'s `offeredByteRate`):
  a pure, static function of settings alone (`frameRate * deriveChunkSize(...)`),
  computed once when a broadcast starts. It never claims to be measured
  goodput — the UI text is explicit: "Offered rate: ~X (not the receiver's
  confirmed rate)".
- **Receiver — decoded goodput** (`receiver/throughput.ts`'s
  `createThroughputEstimator`): a live, observed rate, mirroring
  `progress.ts`'s `createProgressEstimator` design exactly (injectable
  clock, baseline-then-delta measurement) but tracking a decoded-frame
  count × symbol size instead of a fraction.

**New counter needed.** "Successfully decoded symbols per second" required
counting every data frame accepted into the fountain decoder — including
duplicates and repair symbols that don't reduce the missing count — which
`TransferCollection` did not previously expose (only the fraction via
`getProgress()`, which only reflects *new* information). Added
`getDecodedFrameCount()` (increments once per call to `decoder.decodeSymbol()`,
resets in `beginCollecting()` and `reset()`, US-062) as a small, additive
extension of the existing state machine — no existing behavior changed,
all of `collection.test.ts`'s prior assertions passed unmodified.

**Wiring.** Sender: `broadcast-view.ts` computes and shows the offered rate
once in `start()` (it is static for a given settings snapshot, no live
tracking needed), hides it in `stop()`. Receiver: a new
`ui/throughput-panel.ts` re-baselines its estimator whenever a genuinely
different transfer's header is being collected (`header.id` change),
covering both an ordinary New Transfer (US-062's `collection.reset()`
clears the header entirely, so the next `"collecting"` always carries a
different id from before that state) and a competing-transfer `"switch"`
(US-037, which also changes `header.id`) — so a new transfer never inherits
a stale rate from the one before it, without needing any new coordination
with US-062/US-037's own logic.

**TDD school: Chicago.** `throughput.test.ts` (both sender and receiver)
drives the real pure functions against an injected fake clock, no mocks—
same convention as `estimate.test.ts`/`progress.test.ts`. `collection.test.ts`
gained a `getDecodedFrameCount` `describe` block (starts at zero, counts
duplicates, resets on a new transfer, ignores garbage/corrupt bytes) using
the file's own existing real-frame fixture builders.

**Edge cases from the Gherkin, verified against the REAL pipeline, not
just scaffolding.** This project's convention for receiver-decode-path
tickets has been scaffold-only e2e coverage (a genuine round trip needs a
real camera capture, deferred to US-054's recorded fixtures) — but this
repo now has three real recorded fixtures wired through
`e2e/recorded-fixtures.spec.ts` (US-054/US-065), so this ticket's receiver
scenario ("decoded byte rate shown, reflecting successfully decoded
symbols per second") is verified there for real: a `.throughput-panel`
region containing "Decoded rate:" text, asserted against genuine decoded
frames from the `qr-text-transfer`/`qr-file-transfer` fixtures. The sender
scenario ("offered byte rate shown, labelled as offered not confirmed") has
its own direct e2e test (`e2e/sender-throughput.spec.ts`): visible only
while broadcasting, contains the exact "not the receiver's confirmed rate"
wording, and hides on Stop (the "rates reset between transfers" scenario’s
sender half). The receiver half of "rates reset between transfers" is
covered at the logic level by `throughput-panel.ts`'s re-baselining
behavior (reasoned above) rather than a second real-fixture round trip,
since re-running two full fixtures back-to-back in one test would be
disproportionately slow for what is otherwise a straightforward
header-id-change check.

**Open questions.** None — the exact display format (`"1.2 KB/s"` /
`"42 B/s"`) is a presentation-only choice, not spec-mandated, and easy to
restyle in EPIC-12 without touching either logic module.
