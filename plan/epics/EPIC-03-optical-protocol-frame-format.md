# EPIC-03: Optical Protocol & Frame Format (SI-1)

**Status:** in-review

**Labels:** `epic`, `epic: protocol`, `priority: must`

## Summary

Define and implement the on-the-wire optical protocol: the header and data frame
schemas, per-frame checksums, repeated header interleaving, and the single
integer protocol version. This is the physical-layer contract shared by sender
and receiver.

## Goal

Give both devices a self-describing, back-channel-free frame format that a late
joiner can read and that rejects corrupted frames early.

## Scope

- Frame envelope shared by header and data frames.
- Header frame schema (transfer ID, payload type/size, metadata, symbol counts,
  SHA-256, sender settings).
- Data/symbol frame schema (sequence, seed/index, encoded symbol, checksum).
- Per-frame CRC-32 computation and verification.
- Header-frame interleaving at the configured header interval.
- Integer protocol version carried in every frame.

## Out of Scope

- The erasure math itself (EPIC-04).
- QR rendering/decoding libraries (EPIC-01 selection, wired in EPIC-05/06).

## Dependencies

- Depends on: EPIC-01 (codec/QR choices fix field sizes and serialization).
- Blocks: EPIC-04, EPIC-05, EPIC-06, EPIC-07.

## Child User Stories

- US-011 Define the header frame schema — in-review
- US-012 Define the data frame schema — in-review
- US-013 Compute and verify per-frame CRC-32 checksums — in-review
- US-014 Interleave repeated header frames — in-review
- US-015 Carry and validate the integer protocol version — in-review

All five child stories are implemented on `epic/03-optical-protocol-frame-format`
under `src/app/core/protocol/` and are `in-review`; this epic itself is left
`in-review` rather than `done` pending merge-request review.

## References

- System Use Cases: `system-use-cases.adoc` — SI-1.
- PRD: _Frame Model_.
- arc42: `04_solution_strategy.adoc` (Interleaved Header Frames, Fail Fast on
  Version).
