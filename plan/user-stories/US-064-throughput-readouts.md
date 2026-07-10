# US-064: Sender and receiver throughput readouts

**Status:** todo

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
