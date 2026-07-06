# US-044: Generate random high-entropy transfer IDs

**Labels:** `user-story`, `epic: integrity`, `priority: must`, `area: core`
**Epic:** EPIC-07
**Depends on:** US-005
**Blocks:** US-024, US-037

## Story

As the **system**, I want random, high-entropy transfer IDs, so that concurrent or
successive transfers do not collide and the receiver can distinguish them.

## Context

Transfer IDs must be random with enough entropy to avoid accidental collision
during ordinary use (unsigned 32-bit per SI-1, provisional width).

## Acceptance Criteria

```gherkin
Feature: Transfer ID entropy

  Scenario: Random unsigned 32-bit ID
    Given a new transfer starts
    When a transfer ID is generated
    Then it is a random unsigned 32-bit integer in [1, 4294967295]
    And it is drawn from a cryptographically strong source

  Scenario: Restart yields a distinct ID
    Given a restart occurs
    When a new ID is generated
    Then it differs from the previous transfer's ID
```

## References

- PRD: _Integrity and Delivery_.
- System Use Cases: SI-1 (`SYS-SI1-001`).
