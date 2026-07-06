# US-049: Handle no reliable configuration found

**Labels:** `user-story`, `epic: calibration`, `priority: could`, `area: ui`
**Epic:** EPIC-08
**Depends on:** US-046
**Blocks:** —

## Story

As a **calibrator**, I want a clear outcome when no configuration is reliable, so
that I know to improve conditions rather than assume a bad result.

## Context

Calibration may find no reliable configuration under current conditions.

## Acceptance Criteria

```gherkin
Feature: No reliable configuration

  Scenario: Report no reliable config
    Given a completed sweep under poor conditions
    When no configuration meets the reliability threshold
    Then result ERR_NO_RELIABLE_CONFIG is shown
    And guidance suggests improving lighting, distance, or steadiness
```

## References

- PRD: _Calibration Requirements_.
- System Use Cases: `ERR_NO_RELIABLE_CONFIG`.
