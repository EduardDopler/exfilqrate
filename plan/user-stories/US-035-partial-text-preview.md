# US-035: Preview partial text before verification

**Labels:** `user-story`, `epic: receiver`, `priority: should`, `area: ui`
**Epic:** EPIC-06
**Depends on:** US-018, US-031
**Blocks:** —

## Story

As a **receiver**, I want to watch text materialize as symbols arrive, so that I
get early feedback that the right content is coming in.

## Context

Text mode may show provisional partial text before final hash verification, with
placeholders for missing byte ranges. Copy actions stay disabled until
verification succeeds.

## Acceptance Criteria

```gherkin
Feature: Partial text preview

  Scenario: Provisional text fills in
    Given a text transfer in progress
    When source symbols arrive
    Then the text box fills in with placeholders for missing byte ranges

  Scenario: Copy disabled until verified
    Given provisional partial text is shown
    When verification has not yet succeeded
    Then Copy remains disabled
```

## References

- PRD: _Progress Visualization_ (text).
- VISION.md: Progress Visualization.
