# US-019: Enter a text payload

**Labels:** `user-story`, `epic: sender`, `priority: must`, `area: ui`
**Epic:** EPIC-05
**Depends on:** US-006
**Blocks:** US-021

## Story

As a **sender**, I want to type or paste text to send, so that I can move a
configuration snippet or note to another device.

## Context

Text mode transfers the entered Unicode text encoded as UTF-8 bytes and performs
no app-level normalization — in particular, no line-ending conversion.

## Acceptance Criteria

```gherkin
Feature: Text payload input

  Scenario: Enter text
    Given Sender mode with Text selected
    When I enter Unicode text
    Then the payload is the exact UTF-8 bytes of that text

  Scenario: No normalization
    Given text containing CRLF and LF line endings
    When it becomes the payload
    Then line endings are preserved exactly, with no conversion

  Scenario: Empty payload rejected
    Given no text has been entered
    When I try to start a transfer
    Then it is rejected with ERR_EMPTY_PAYLOAD
```

## References

- PRD: _Sender Payload Input_.
- Use Case: UC-01 (BR-001, BR-002, BR-004).
