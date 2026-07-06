# US-013: Compute and verify per-frame CRC-32 checksums

**Labels:** `user-story`, `epic: protocol`, `priority: must`, `area: core`
**Epic:** EPIC-03
**Depends on:** US-011, US-012
**Blocks:** US-017

## Story

As the **receiver**, I want corrupted frames rejected early via a per-frame
checksum, so that partial optical corruption never poisons reconstruction.

## Context

Per-frame checksums must reject corrupted frames early. The camera keeps reading;
no dialog is shown for a rejected frame.

## Acceptance Criteria

```gherkin
Feature: Per-frame checksum

  Scenario: Valid frame accepted
    Given a frame whose CRC-32 matches its checksum field
    When it is processed
    Then it is accepted for further handling

  Scenario: Corrupted frame discarded silently
    Given a frame whose CRC-32 does not match its checksum field
    When it is processed
    Then the frame is discarded
    And reconstruction progress is unaffected
    And no error dialog is shown
```

- Checksum computed over serialized frame bytes with the checksum field zeroed.

## References

- System Use Cases: SI-1 (`SYS-SI1-003`), `ERR_FRAME_CHECKSUM`.
- PRD: _Integrity and Delivery_.
