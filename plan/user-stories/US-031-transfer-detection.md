# US-031: Detect a transfer and display its header

**Labels:** `user-story`, `epic: receiver`, `priority: must`, `area: core`
**Epic:** EPIC-06
**Depends on:** US-030, US-002, US-011, US-024
**Blocks:** US-033, US-042

## Story

As a **receiver**, I want collection to begin automatically and show the transfer
metadata as soon as a header is readable, so that I do not need an explicit accept
step.

## Context

The receiver begins collecting automatically when it decodes compatible frames,
requires no accept step after the header, and shows metadata as soon as a header
is readable.

## Acceptance Criteria

```gherkin
Feature: Transfer detection

  Scenario: Auto-start on compatible frames
    Given the camera is aimed at a compatible stream
    When compatible transfer frames are decoded
    Then collection begins automatically without an accept step

  Scenario: Metadata shown from the header
    Given a readable header frame
    When it is decoded
    Then transfer ID, payload type, size, file name (if any), total symbols,
      and expected SHA-256 are displayed
```

## References

- PRD: _Receiver Transfer Detection_.
- Use Cases: UC-04, UC-05.
- System Use Cases: SI-1.
