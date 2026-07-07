# US-013: Compute and verify per-frame CRC-32 checksums

**Status:** in-review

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

## Analysis (2026-07-07 09:45)

**Approach.** This ticket needs concrete bytes to hash, so it is where the
"serialization is provisional" wire format gets fixed for the first time (SI-1).
Three new modules:

- `serialize.ts`: `serializeHeaderFrame`/`serializeDataFrame(frame): Uint8Array`,
  a small fixed-layout binary encoder (frame-type byte, fixed-width integers,
  length-prefixed strings/bytes) documented inline as provisional — it satisfies
  SI-1's request for compact binary framing over Base64-in-JSON, but the exact
  byte layout may still change once QR byte-mode capacity is measured (US-002
  spike numbers, ADR 5). Both serializers always encode the `c` (checksum)
  field as zero, per the spec rule "checksum computed over serialized frame
  bytes with the checksum field zeroed" — the real value is never part of its
  own hash input.
- `crc32.ts`: a standard table-based CRC-32 (IEEE 802.3 / zlib polynomial
  `0xEDB88320`) pure function, verified against the well-known check value
  `CRC-32("123456789") === 0xCBF43926`.
- `checksum.ts`: `sealFrame(frame)` (computes the real checksum from the
  zeroed-`c` serialization and returns a copy with `c` set),
  `verifyFrameChecksum(frame)` (recomputes and compares), and `processFrame(frame)`
  implementing the two Gherkin scenarios directly — accepted frames pass
  through unchanged, corrupted frames are silently discarded (no thrown error,
  no dialog; the camera loop simply continues per `SYS-SI1-003`).

**Affected files.** New `serialize.ts`, `crc32.ts`, `checksum.ts` (each with a
`.test.ts`) under `src/app/core/protocol/`; barrel `index.ts` updated.

**TDD school.** Chicago for `crc32.ts` (pure function, known-answer tests) and
`serialize.ts` (round-trip byte-level assertions). `checksum.ts`'s
`processFrame` is also pure/stateless — no collaborators to fake — so Chicago
throughout.

**Edge cases from the Gherkin.**
- A frame sealed by `sealFrame` and then verified by `verifyFrameChecksum` must
  round-trip as valid.
- Flipping any single byte of a sealed frame's `d`/payload-bearing field must be
  caught by `verifyFrameChecksum` (corruption sensitivity, not just presence).
- A frame whose `c` was tampered with directly (checksum itself corrupted) must
  also fail verification.
- `processFrame` never throws on a corrupted frame — discarding is a return
  value (`{ accepted: false }`), not an exception, matching "no error dialog is
  shown."
- Header and data frames both go through the same `sealFrame`/`verifyFrameChecksum`
  pair (checksum is a cross-cutting frame concern, not type-specific).

**Open questions.** None — the exact binary layout is explicitly provisional in
SI-1 and is only a stand-in until QR byte-mode packing is exercised for real in
EPIC-05/06.
