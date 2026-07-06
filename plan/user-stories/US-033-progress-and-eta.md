# US-033: Show progress and estimated remaining time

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
