# US-025: Abort and restart under a new transfer ID

**Labels:** `user-story`, `epic: sender`, `priority: must`, `area: core`
**Epic:** EPIC-05
**Depends on:** US-024
**Blocks:** US-037

## Story

As a **sender**, I want aborting and restarting to issue a new transfer ID, so
that the receiver can cleanly discard stale partial data when I change settings.

## Context

Aborting and restarting a transfer must issue a new transfer ID. A restart lets
the receiver cleanly abandon prior partial data.

## Acceptance Criteria

```gherkin
Feature: Abort and restart

  Scenario: Restart issues a new transfer ID
    Given a transfer is streaming with transfer ID A
    When I abort and start again
    Then streaming stops for A
    And a new transfer with a different transfer ID B begins

  Scenario: Restart after lowering speed
    Given the receiver reported trouble
    When I lower the frame rate and restart
    Then the new stream uses the new settings and a new transfer ID
```

## References

- PRD: _Sender Transmission Behavior_.
- Use Case: UC-03.
- arc42: `05_building_block_view.adoc` (State Coordinator).
