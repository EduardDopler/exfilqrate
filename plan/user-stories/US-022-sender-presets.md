# US-022: Choose a sender preset

**Labels:** `user-story`, `epic: sender`, `priority: must`, `area: ui`
**Epic:** EPIC-05
**Depends on:** US-003
**Blocks:** US-024

## Story

As a **sender**, I want to pick from clear presets, so that I can choose a good
configuration without understanding QR internals.

## Context

The settings UI shows presets first: Reliable, Balanced, Fast, Maximum. Manual
settings are hidden until requested.

## Acceptance Criteria

```gherkin
Feature: Sender presets

  Scenario: Presets shown first
    Given the sender settings UI
    When it opens
    Then Reliable, Balanced, Fast, and Maximum presets are shown first
    And manual settings are hidden until I choose Manual

  Scenario: Maximum is marked demanding
    Given the preset list
    When I view Maximum
    Then it is clearly marked as demanding

  Scenario: Preset applies concrete parameters
    Given I select a preset
    When it applies
    Then it sets the QR density, ECC, frame rate, header interval, and chunk size
      from the defined mapping
```

## References

- PRD: _Sender Settings_.
- Depends on preset mappings from US-003.
