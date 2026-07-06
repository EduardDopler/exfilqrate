# US-040: Deliver a verified file

**Labels:** `user-story`, `epic: receiver`, `priority: must`, `area: ui`
**Epic:** EPIC-06
**Depends on:** US-042
**Blocks:** US-039

## Story

As a **receiver**, I want to save or download a verified file under its original
name, so that I keep exactly the bytes that passed the hash check.

## Context

After verification, offer Save/Download using the original file name when
available, subject to browser/OS sanitization. The app never auto-saves.

## Acceptance Criteria

```gherkin
Feature: File delivery

  Scenario: Save or download after verification
    Given a file payload passed hash verification
    When delivery is shown
    Then Save/Download is offered
    And the original file name is suggested when available

  Scenario: OS may sanitize the name
    Given a suggested Unicode file name
    When the browser or OS saves it
    Then name sanitization by the browser/OS is allowed

  Scenario: No auto-save
    Given verification succeeded
    When delivery is shown
    Then nothing is saved automatically
```

## References

- PRD: _Integrity and Delivery_ (other file), _Sender Payload Input_ (names).
- Use Case: UC-05.
- System Use Cases: SI-3.
