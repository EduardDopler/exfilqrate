# US-052: Explain unavailable features and capabilities

**Labels:** `user-story`, `epic: compatibility`, `priority: should`, `area: ui`
**Epic:** EPIC-09
**Depends on:** US-050
**Blocks:** —

## Story

As a **user**, I want unavailable features explained with recovery actions, so that
I understand why something does not work and how to fix it.

## Context

When a feature is unavailable — missing/blocked camera, missing Web APIs,
unavailable QR support, disabled JAB — the app must explain the state and, if
possible, the recovery action. In a future version, if the receiver does not
support a sender-selected feature, it must tell the user which compatible sender
settings to choose.

## Acceptance Criteria

```gherkin
Feature: Unavailable features

  Scenario: Explain an unavailable capability
    Given a required capability is missing or blocked
    When the user reaches the affected feature
    Then the unavailable state is explained
    And a recovery action is offered when one exists

  Scenario: Guide toward compatible settings
    Given a future receiver lacks support for a sender-selected feature
    When the mismatch is detected
    Then the receiver tells the user which compatible sender settings to choose
```

## References

- PRD: _Barcode Formats_, _Compatibility Requirements_.
- System Use Cases: SI-6.
- Use Case: UC-11.
