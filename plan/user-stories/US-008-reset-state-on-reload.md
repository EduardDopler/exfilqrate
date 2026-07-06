# US-008: Reset active transfer state on reload

**Labels:** `user-story`, `epic: foundation`, `priority: must`, `area: core`
**Epic:** EPIC-02
**Depends on:** US-005
**Blocks:** —

## Story

As a **user**, I want reloading the app to reset active transfer state, so that no
payload or partial transfer lingers unexpectedly.

## Context

Active transfer state must be in memory only. Reloading the site or PWA must reset
active sender and receiver transfer state. No payload persists unless the user
explicitly copies, saves, or downloads it.

## Acceptance Criteria

```gherkin
Feature: Volatile transfer state

  Scenario: Reload clears state
    Given an active sender or receiver transfer with payload in memory
    When I reload the site or restart the PWA
    Then active transfer state is reset
    And no payload data was written to persistent storage

  Scenario: No transfer history retained
    Given a completed transfer
    When I reopen the app
    Then no transfer history is retained by default
```

## References

- PRD: _Transfer State and Persistence_, _Security, Privacy, and Safety
  Requirements_.
- arc42: `04_solution_strategy.adoc` (Pure Volatile Storage Lifecycle).
