# US-023: Adjust manual and advanced settings

**Labels:** `user-story`, `epic: sender`, `priority: should`, `area: ui`
**Epic:** EPIC-05
**Depends on:** US-022
**Blocks:** —

## Story

As an **advanced sender**, I want manual and advanced settings, so that I can tune
the stream for unusual conditions.

## Context

Manual basic settings expose barcode format and frame rate. Advanced settings
(behind a further toggle) expose ECC level, symbol/density level, header repeat
interval, coding overhead/redundancy target, and source-symbol/chunk size. Any
deviation from a preset becomes Custom.

## Acceptance Criteria

```gherkin
Feature: Manual and advanced settings

  Scenario: Manual basic settings
    Given I choose Manual
    When the manual panel opens
    Then I can set barcode format and frame rate

  Scenario: Advanced settings behind a toggle
    Given the manual panel is open
    When I enable Advanced
    Then I can set ECC level, density, header interval, redundancy target,
      and chunk size

  Scenario: Deviation becomes Custom
    Given a preset is selected
    When I change any setting away from it
    Then the selection becomes Custom rather than staying on the preset
```

## References

- PRD: _Sender Settings_.
- arc42: `04_solution_strategy.adoc` (Presets and Manual Control Hierarchy).
