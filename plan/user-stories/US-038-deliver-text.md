# US-038: Deliver verified text

**Labels:** `user-story`, `epic: receiver`, `priority: must`, `area: ui`
**Epic:** EPIC-06
**Depends on:** US-042, US-035
**Blocks:** —

## Story

As a **receiver**, I want the verified text shown read-only with explicit actions,
so that I can copy, save, or download it deliberately.

## Context

After verification, show the verified text in a read-only box and offer Copy and
Save/Download. The app never auto-saves. Copy stays disabled until verification.

## Acceptance Criteria

```gherkin
Feature: Text delivery

  Scenario: Verified text and actions
    Given a text payload passed hash verification
    When delivery is shown
    Then the verified text appears in a read-only box
    And Copy and Save/Download actions are offered

  Scenario: No auto-save
    Given verification succeeded
    When delivery is shown
    Then nothing is saved or downloaded automatically
```

## References

- PRD: _Integrity and Delivery_ (text).
- Use Case: UC-04.
- System Use Cases: SI-3.
