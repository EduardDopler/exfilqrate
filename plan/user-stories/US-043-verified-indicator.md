# US-043: Show a Verified indicator with hash details

**Labels:** `user-story`, `epic: integrity`, `priority: should`, `area: ui`
**Epic:** EPIC-07
**Depends on:** US-042
**Blocks:** —

## Story

As a **receiver**, I want a simple Verified indicator that can reveal the full
hash, so that I get a clear result without hash clutter but can inspect details.

## Context

The main UI shows Verified rather than the full hash. Tapping verification details
reveals the full hash and an option to copy it.

## Acceptance Criteria

```gherkin
Feature: Verified indicator

  Scenario: Show Verified, not the hash
    Given a verified payload
    When the result is shown
    Then the UI shows "Verified" rather than the full hash

  Scenario: Reveal and copy the hash
    Given the Verified result
    When I open verification details
    Then the full 64-char hash is revealed with an option to copy it
```

## References

- PRD: _Integrity and Delivery_.
