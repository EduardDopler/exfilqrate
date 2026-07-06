# US-032: Join a transfer already in progress

**Labels:** `user-story`, `epic: receiver`, `priority: must`, `area: core`
**Epic:** EPIC-06
**Depends on:** US-031, US-014
**Blocks:** —

## Story

As a **receiver**, I want to join a transfer that already started, so that I still
obtain the complete verified payload without asking the sender to restart.

## Context

Header frames repeat throughout the stream so a receiver can join late. Because the
fountain stream is rateless, symbols collected from any point contribute.

## Acceptance Criteria

```gherkin
Feature: Join in progress

  Scenario: Late join succeeds
    Given a transfer has been streaming for a while
    When I start receiving now
    Then I read a repeated header and begin collecting immediately
    And I can reach full reconstruction from symbols collected from this point on
```

## References

- PRD: _Receiver Transfer Detection_.
- Use Case: UC-06.
