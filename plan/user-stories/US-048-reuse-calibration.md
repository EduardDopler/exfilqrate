# US-048: Reuse the last calibration result with expiry

**Labels:** `user-story`, `epic: calibration`, `priority: could`, `area: storage`
**Epic:** EPIC-08
**Depends on:** US-047
**Blocks:** —

## Story

As a **calibrator**, I want to reuse a stored calibration result until the protocol
changes, so that I can pick settings across sessions without re-sweeping.

## Context

Stored results expire only when the protocol version changes. Reuse is
display-only. If none exists, suggest running calibration.

## Acceptance Criteria

```gherkin
Feature: Reuse calibration

  Scenario: Reuse a valid result
    Given a stored result whose protocol version matches the current one
    When I open Settings or Calibration
    Then the stored recommendation is offered (display-only)

  Scenario: Expire on protocol change
    Given a stored result whose protocol version no longer matches
    When it is read
    Then it is treated as expired, the key is deleted, and re-calibration is
      suggested (ERR_CALIBRATION_EXPIRED)

  Scenario: No stored result
    Given no stored result exists
    When I open Settings or Calibration
    Then ERR_NO_CALIBRATION is handled by suggesting a calibration run
```

## References

- PRD: _Calibration Storage_.
- Use Case: UC-09.
- System Use Cases: SI-2, `ERR_CALIBRATION_EXPIRED`, `ERR_NO_CALIBRATION`.
