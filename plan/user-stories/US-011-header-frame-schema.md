# US-011: Define the header frame schema

**Labels:** `user-story`, `epic: protocol`, `priority: must`, `area: core`
**Epic:** EPIC-03
**Depends on:** US-004
**Blocks:** US-021, US-031, US-041

## Story

As the **receiver**, I want each header frame to carry complete transfer metadata,
so that I can initialize collection and verification without any back-channel.

## Context

Header frames must be self-describing and repeat throughout the stream. Field set
is normative; serialization is provisional and should favor compact binary
framing in QR byte mode.

## Acceptance Criteria

```gherkin
Feature: Header frame schema

  Scenario: Header carries required fields
    Given a transfer is prepared
    When a header frame is built
    Then it includes frame type "H", protocol version, transfer ID, payload type,
      payload size, file name and MIME when applicable, total source symbols,
      symbol size, expected SHA-256, sender settings (fps, ecc), and a checksum

  Scenario: Header validation
    Given a decoded header frame
    When it is validated
    Then out-of-range or missing required fields are rejected
```

- Field ranges follow SI-1 (e.g. transfer ID unsigned 32-bit, hash 64-char
  lowercase hex).
- Serialization choice documented as provisional.

## References

- System Use Cases: SI-1 (Header Frame Schema), `SYS-SI1-006`.
- PRD: _Frame Model_.
