# US-009: Clear state with a New Transfer action

**Labels:** `user-story`, `epic: foundation`, `priority: must`, `area: ui`
**Epic:** EPIC-02
**Depends on:** US-008
**Blocks:** —

## Story

As a **user**, I want a New Transfer action, so that I can clear the current
payload and start fresh without reloading.

## Context

A New Transfer action must clear the current payload and transfer state.

## Acceptance Criteria

```gherkin
Feature: New Transfer reset

  Scenario: New Transfer clears everything
    Given a payload and transfer state exist in memory
    When I choose New Transfer
    Then the current payload and transfer state are cleared
    And the app returns to a ready-to-start state
    And nothing was persisted unless I had explicitly copied, saved, or downloaded
```

## References

- PRD: _Transfer State and Persistence_.
- Actor-Goal List: Start a new transfer / reset state.
