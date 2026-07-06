# US-029: Warn about rapid flashing

**Labels:** `user-story`, `epic: sender`, `priority: should`, `area: ui`, `type: safety`
**Epic:** EPIC-05
**Depends on:** US-021
**Blocks:** —

## Story

As a **sender**, I want a clear note that rapid flashing may occur, so that I and
bystanders are not surprised or harmed by the transfer method.

## Context

The app must show a note that rapid flashing may occur because of the transfer
method.

## Acceptance Criteria

```gherkin
Feature: Flashing safety note

  Scenario: Flashing note shown before transmission
    Given the sender is about to start a transfer
    When the preflight or start control is shown
    Then a note warns that rapid flashing may occur during transmission
```

## References

- PRD: _Sender Payload Review_, _Security, Privacy, and Safety Requirements_.
