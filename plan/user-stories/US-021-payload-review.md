# US-021: Review the payload before sending

**Labels:** `user-story`, `epic: sender`, `priority: must`, `area: ui`
**Epic:** EPIC-05
**Depends on:** US-019, US-020, US-041, US-011
**Blocks:** US-024

## Story

As a **sender**, I want a preflight review of what I am about to send, so that I
can confirm the content and settings before flashing begins.

## Context

Before transmission the sender shows payload type, size details, hash status, a
random transfer ID, the protocol version, an image thumbnail when applicable, and
a flashing note.

## Acceptance Criteria

```gherkin
Feature: Payload review

  Scenario: Text review
    Given a text payload
    When the preflight screen shows
    Then it displays character count, byte size, SHA-256 status, transfer ID,
      and protocol version

  Scenario: File review
    Given a file payload
    When the preflight screen shows
    Then it displays file name, byte size, MIME type when available, SHA-256
      status, transfer ID, and protocol version

  Scenario: Flashing note present
    Given any payload
    When the preflight screen shows
    Then a note warns that rapid flashing may occur during transmission
```

## References

- PRD: _Sender Payload Review_.
- Use Cases: UC-01, UC-02.
