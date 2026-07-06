# US-034: Show contextual aiming guidance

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
