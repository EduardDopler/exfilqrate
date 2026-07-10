# US-071: Style Calibration

**Status:** todo

**Labels:** `user-story`, `epic: design`, `priority: could`, `area: ui`
**Epic:** EPIC-12
**Depends on:** US-067
**Blocks:** —

## Story

As a **user calibrating my devices**, I want a distinct, intuitive calibration
experience, so that the training sweep and its recommendation feel guided rather
than technical.

## Context

Calibration is a distinct activity from ordinary sending and receiving, and
deserves its own styling and a clear, guided flow on both the playing and
measuring sides. The exact presentation is still open; a minimal, coherent
version is acceptable first, with a more polished treatment later. It should make
starting, waiting, and reading the recommendation obvious, and clearly signal the
minimum time to let the sweep run before finishing.

## Acceptance Criteria

```gherkin
Feature: Calibration styling

  Scenario: Calibration reads as distinct
    Given the calibration surfaces on the Sender and Receiver sides
    When I view them
    Then they are visually distinct from ordinary send/receive and clearly a
      calibration activity

  Scenario: Guided flow
    Given I begin calibration
    When I play or measure the sweep
    Then starting, waiting, and finishing are intuitive, with the minimum run
      time clearly indicated

  Scenario: Recommendation is prominent
    Given a calibration result
    When it is ready
    Then the recommended configuration is presented prominently and clearly
```

## References

- PRD: _Calibration Requirements_, _Visual Design and Theming_.
- System Use Cases: SI-2.
- Use Cases: UC-08, UC-09.
- Related: US-045, US-046, US-049.
