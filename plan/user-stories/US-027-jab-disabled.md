# US-027: Show JAB as a disabled future format

**Labels:** `user-story`, `epic: sender`, `priority: should`, `area: ui`
**Epic:** EPIC-05
**Depends on:** US-022
**Blocks:** —

## Story

As a **sender**, I want to see that JAB code is a planned future format that is
currently disabled, so that I understand why I cannot select it.

## Context

JAB must be visible as a future capability but disabled in v1, with an explanation
of why it is unavailable.

## Acceptance Criteria

```gherkin
Feature: JAB disabled

  Scenario: JAB visible but disabled
    Given the barcode format options
    When I view them
    Then QR is selectable and JAB is visible but disabled

  Scenario: Explanation given
    Given JAB is disabled
    When I focus or hover it
    Then a message explains it will arrive in a later version

  Scenario: Selecting an unsupported format is rejected
    Given a disabled/future format
    When it is somehow requested
    Then the app returns ERR_UNSUPPORTED_FORMAT
```

## References

- PRD: _Barcode Formats_.
- System Use Cases: `ERR_UNSUPPORTED_FORMAT`.
