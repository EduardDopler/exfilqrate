# US-039: Deliver a verified image

**Labels:** `user-story`, `epic: receiver`, `priority: should`, `area: ui`
**Epic:** EPIC-06
**Depends on:** US-042, US-040
**Blocks:** —

## Story

As a **receiver**, I want a verified image previewed with copy and save options, so
that I can view and keep it deliberately.

## Context

After verification, show a verified image preview, offer Copy when browser support
exists, and offer Save/Download. Image previews appear only after verification.

## Acceptance Criteria

```gherkin
Feature: Image delivery

  Scenario: Verified image preview
    Given an image file passed hash verification
    When delivery is shown
    Then a verified image preview is displayed
    And Save/Download is offered, plus Copy where the browser supports it

  Scenario: No preview before verification
    Given an image transfer not yet verified
    When it is in progress
    Then no image preview is shown (grid only)
```

## References

- PRD: _Integrity and Delivery_ (image), _Progress Visualization_.
- Use Case: UC-05.
