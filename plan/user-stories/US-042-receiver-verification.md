# US-042: Verify the reconstructed payload hash

**Labels:** `user-story`, `epic: integrity`, `priority: must`, `area: core`
**Epic:** EPIC-07
**Depends on:** US-017, US-041, US-031
**Blocks:** US-038, US-039, US-040

## Story

As a **receiver**, I want the reconstructed payload hashed and compared to the
header hash, so that success is reported only on an exact match.

## Context

The receiver computes SHA-256 over reconstructed bytes and reports success only
when it matches the header hash. Delivery actions are gated on this identity.

## Acceptance Criteria

```gherkin
Feature: Receiver verification

  Scenario: Hash match verifies
    Given reconstruction is complete
    When the receiver computes SHA-256 over the reconstructed bytes
    And it matches the header hash
    Then result VERIFIED is reported and delivery actions are enabled

  Scenario: Hash mismatch fails
    Given reconstruction is complete
    When the computed hash does not match the header hash
    Then result ERR_HASH_MISMATCH is reported
    And no delivery action is offered
```

## References

- PRD: _Integrity and Delivery_.
- System Use Cases: `ERR_HASH_MISMATCH`, `OK`/`VERIFIED`.
- Use Cases: UC-04, UC-05.
