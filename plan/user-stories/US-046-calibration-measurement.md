# US-046: Measure and recommend a calibration result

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
