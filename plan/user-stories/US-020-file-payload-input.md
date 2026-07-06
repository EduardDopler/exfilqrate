# US-020: Select a file payload

**Labels:** `user-story`, `epic: sender`, `priority: must`, `area: ui`
**Epic:** EPIC-05
**Depends on:** US-006
**Blocks:** US-021

## Story

As a **sender**, I want to select a single file to send, so that I can move it to
another device across an air gap.

## Context

File mode preserves the selected file bytes exactly and carries file name and MIME
type metadata when available. A transfer contains exactly one payload.

## Acceptance Criteria

```gherkin
Feature: File payload input

  Scenario: Select a file
    Given Sender mode with File selected
    When I choose a file
    Then the payload is the exact bytes of that file
    And its file name and MIME type are captured when available

  Scenario: One payload per transfer
    Given a file is selected
    When I look at the payload
    Then it is exactly one file (no multi-file or folder selection)

  Scenario: Empty selection rejected
    Given no file has been selected
    When I try to start a transfer
    Then it is rejected with ERR_EMPTY_PAYLOAD
```

## References

- PRD: _Sender Payload Input_.
- Use Case: UC-02 (BR-001, BR-002, BR-004).
