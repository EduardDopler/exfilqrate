# US-003: Define provisional preset parameter mappings

**Labels:** `user-story`, `epic: discovery`, `priority: must`, `type: spike`
**Epic:** EPIC-01
**Depends on:** US-001, US-002
**Blocks:** US-022

## Story

As the **project team**, I want concrete QR capacities, frame rates, and ECC
mappings for the Reliable, Balanced, Fast, and Maximum presets, so that the
sender settings UI can be built on real values instead of placeholders.

## Context

The PRD defines preset intent only. Exact QR capacities, frame rates, and ECC
mappings must be set after QR-library selection and calibration testing, then
documented before the preset UI is implemented.

## Acceptance Criteria

```gherkin
Feature: Preset parameter mapping

  Scenario: Each preset maps to concrete parameters
    Given the QR encoder capacities and codec symbol sizes are known
    When the four presets are defined
    Then Reliable, Balanced, Fast, and Maximum each map to a QR version/density,
      an ECC level, a frame rate, a header interval, and a symbol/chunk size
    And each mapping records the conditions it targets
```

- Values are marked provisional and traceable to test evidence.
- Frame size stays within the QR byte-mode capacity for the chosen version/ECC.
- Outcome feeds the decision record (US-004) and unblocks US-022.

## References

- PRD: _Sender Settings_, _Required Technical Discovery_.
- System Use Cases: SI-1 (provisional values).
