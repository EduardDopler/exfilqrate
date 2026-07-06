# US-028: Preview an image thumbnail on preflight

**Labels:** `user-story`, `epic: sender`, `priority: should`, `area: ui`
**Epic:** EPIC-05
**Depends on:** US-021
**Blocks:** —

## Story

As a **sender**, I want a thumbnail of an image file before sending, so that I can
confirm I selected the right content at a glance.

## Context

For image files, the sender shows a thumbnail preview on preflight so the user can
confirm the selected content.

## Acceptance Criteria

```gherkin
Feature: Image thumbnail on preflight

  Scenario: Image file shows a thumbnail
    Given a selected file whose MIME type is an image
    When the preflight screen shows
    Then a thumbnail preview of the image is displayed

  Scenario: Non-image files show no thumbnail
    Given a non-image file
    When the preflight screen shows
    Then no thumbnail is shown, only metadata
```

## References

- PRD: _Sender Payload Review_.
- Use Case: UC-02.
