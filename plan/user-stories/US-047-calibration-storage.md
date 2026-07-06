# US-047: Store the last calibration result locally

**Labels:** `user-story`, `epic: calibration`, `priority: should`, `area: storage`
**Epic:** EPIC-08
**Depends on:** US-046
**Blocks:** US-048

## Story

As a **calibrator**, I want my last calibration result stored locally, so that I
can reuse it later without re-running the sweep.

## Context

The app may remember the last calibration result in localStorage, storing only
allowlisted non-sensitive fields and never payload content, real transfer
metadata, or camera frames.

## Acceptance Criteria

```gherkin
Feature: Calibration storage

  Scenario: Store allowlisted fields only
    Given a successful calibration result
    When it is stored under key exfilqrate_calibration_v1
    Then only timestamp, device label, protocol version, barcode format, frame
      rate, ECC, density, decode rate, throughput, and recommendation are written

  Scenario: Never store sensitive data
    Given any calibration write
    When storage occurs
    Then no payload content, real transfer metadata, or camera frames are stored

  Scenario: Storage unavailable
    Given localStorage is blocked or over quota
    When a write is attempted
    Then result ERR_STORAGE_UNAVAILABLE is surfaced gracefully
```

## References

- PRD: _Calibration Storage_.
- System Use Cases: SI-2, `ERR_STORAGE_UNAVAILABLE`.
- arc42: `04_solution_strategy.adoc` (Non-Intrusive Local Persistence).
