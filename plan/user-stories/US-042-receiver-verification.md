# US-042: Verify the reconstructed payload hash

**Status:** in-review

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

## Analysis (2026-07-08 09:15)

All three dependencies (US-017 fountain decode, US-041 sender SHA-256,
US-031 transfer detection) are `done` on `main`, merged in via EPIC-04/06/07.
`createTransferCollection()` (US-032/US-037, `src/app/receiver/collection.ts`)
already reaches a `{status: "complete", header, payload}` state once the
fountain decoder finishes — this ticket only adds the verification step on
top of that, per `supplementary-state-machines.adoc`'s ReceiveSession states
(`Reconstructing → Verifying → Verified | Failed`).

**Approach:** a new `src/app/receiver/verification.ts` module,
`createTransferVerification(collection)`, mirrors the existing factory shape
(`getState`/`subscribe`) used throughout (`createAppState`,
`createPayloadReview`, `createTransferCollection`). It subscribes to the
collection and, the first time it observes `"complete"`, calls US-041's
`hashPayload(payload)` (already exported from `core/io`) and compares the
resulting hex digest to `header.h` (the header's normative SHA-256, US-011).
Reports `{status: "verified", hash}` on an exact match or `{status:
"failed"}` otherwise (`ERR_HASH_MISMATCH`) — this maps 1:1 onto the two
Gherkin scenarios. An intermediate `{status: "verifying"}` state covers the
async gap while the digest is computing (mirrors `HashStatus`'s
`"computing"`/`"ready"` split in `sender/review.ts`), and `{status:
"pending"}` is the initial state before collection ever completes.

**Delivery gating:** US-038/US-039/US-040 (Deliver text/file/image) are
separate, not-yet-eligible EPIC-06 tickets — out of scope for this ticket and
this epic branch. This module only needs to expose the verification result
so a future delivery-gating consumer can check `status === "verified"`; no
delivery UI exists yet to gate.

**TDD school:** Chicago (state-based, real collaborators) — matches
`collection.test.ts`'s established pattern of feeding real sealed/serialized
frames through `encode()`/`buildHeaderFrame`/`sealFrame` rather than mocking.
`hashPayload` itself already uses the real `crypto.subtle` (Node's WebCrypto,
no stubbing needed, confirmed by `core/io/index.test.ts`).

**Edge cases from the Gherkin:**
- Match → `"verified"` with the hash exposed (needed by US-043 next).
- Mismatch → `"failed"`, no hash exposed, matching "no delivery action is
  offered".
- Verification must fire exactly once per completed transfer (a `started`
  guard prevents redundant re-hashing if `collection`'s complete state were
  ever re-notified).

**Open questions:** none — scope is narrow and fully unblocked.
