# US-037: Resolve a competing-transfer conflict

**Labels:** `user-story`, `epic: receiver`, `priority: must`, `area: core`
**Epic:** EPIC-06
**Depends on:** US-031, US-025
**Blocks:** —

## Story

As a **receiver**, I want brief foreign frames ignored but sustained ones to prompt
a choice, so that I never silently lose progress when another transfer appears.

## Context

If frames from another transfer appear during an active receive, the receiver
warns the user and offers a choice only when meaningful. Brief accidental frames
must not silently discard progress.

## Acceptance Criteria

```gherkin
Feature: Competing transfer

  Scenario: Transient foreign frames ignored
    Given an active receive
    When a few intermittent frames with a different transfer ID appear
    Then they are ignored and current progress is preserved

  Scenario: Sustained foreign transfer prompts a choice
    Given an active receive
    When frames with a different transfer ID persist (more than 3 in a row)
    Then result ERR_COMPETING_TRANSFER prompts the user
    And options are: switch to the new transfer (set current aside) or continue

  Scenario: Switch to a restarted sender
    Given the sender restarted with a new transfer ID
    When I choose to switch
    Then stale partial data is set aside and the new transfer begins
```

## References

- PRD: _Receiver Transfer Detection_.
- Use Case: UC-07.
- System Use Cases: SI-1 (`SYS-SI1-005`), `ERR_COMPETING_TRANSFER`.
