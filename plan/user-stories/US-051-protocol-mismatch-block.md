# US-051: Block receiving on protocol mismatch with guidance

**Labels:** `user-story`, `epic: compatibility`, `priority: must`, `area: core`
**Epic:** EPIC-09
**Depends on:** US-015, US-050
**Blocks:** —

## Story

As a **receiver**, I want a protocol mismatch to block receiving with clear
guidance, so that I do not waste effort on an incompatible stream.

## Context

Protocol version mismatch must block receiving and explain both observed protocol
versions and how to recover. Sender and receiver app versions may differ as long
as protocol versions match exactly.

## Acceptance Criteria

```gherkin
Feature: Protocol mismatch

  Scenario: Mismatch blocks receiving
    Given a decoded header carries a protocol version different from the receiver's
    When it is validated
    Then receiving is blocked with result ERR_PROTO_MISMATCH
    And both observed protocol versions are shown
    And guidance says to update both devices and refresh offline caches
```

## References

- PRD: _App and Protocol Versioning_.
- Use Case: UC-10.
- System Use Cases: SI-1 (`SYS-SI1-004`), `ERR_PROTO_MISMATCH`.
