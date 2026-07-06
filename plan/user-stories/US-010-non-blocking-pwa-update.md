# US-010: Offer a non-blocking PWA update

**Labels:** `user-story`, `epic: foundation`, `priority: should`, `area: pwa`
**Epic:** EPIC-02
**Depends on:** US-007
**Blocks:** —

## Story

As a **user**, I want to be told when a newer app version is available without
being interrupted, so that I can update at a safe time.

## Context

If the PWA detects a newer app version, it should offer a non-blocking update
action and must not interrupt an active transfer.

## Acceptance Criteria

```gherkin
Feature: Non-blocking PWA update

  Scenario: Update offered while idle
    Given a newer app version is available
    When I am not in an active transfer
    Then a non-blocking update action is offered

  Scenario: Update never interrupts a transfer
    Given a newer app version is available
    And a transfer is active
    When the update is detected
    Then the active transfer is not interrupted
```

## References

- PRD: _App and Protocol Versioning_.
- System Use Cases: SI-6 (`EVT_UPDATE_AVAILABLE`).
