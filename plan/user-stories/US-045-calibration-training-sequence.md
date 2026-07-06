# US-045: Play the calibration training sequence

**Labels:** `user-story`, `epic: calibration`, `priority: should`, `area: ui`
**Epic:** EPIC-08
**Depends on:** US-002, US-011
**Blocks:** US-046

## Story

As a **calibrator**, I want the sender to play a fixed, self-describing training
sweep, so that the receiver can measure each configuration with no back-channel.

## Context

Calibration is QR-only in v1. The sender plays a fixed pre-scripted training
sequence where every frame embeds its format, density, ECC, and frame index with
known verifiable content. Calibration sweeps presets, frame rates, and ECC levels.

## Acceptance Criteria

```gherkin
Feature: Calibration training sequence

  Scenario: Self-describing sweep
    Given calibration mode on the sender
    When the training sequence plays
    Then each frame embeds its barcode format, density, ECC level, and frame index
    And it carries known content the receiver can verify

  Scenario: Sweep coverage
    Given calibration runs
    When the sweep plays
    Then it covers presets, frame rates, and ECC levels where supported
    And JAB appears as unavailable/future
```

## References

- PRD: _Calibration Requirements_.
- Use Case: UC-08.
