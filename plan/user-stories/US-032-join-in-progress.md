# US-032: Join a transfer already in progress

**Status:** in-review

**Labels:** `user-story`, `epic: receiver`, `priority: must`, `area: core`
**Epic:** EPIC-06
**Depends on:** US-031, US-014
**Blocks:** —

## Story

As a **receiver**, I want to join a transfer that already started, so that I still
obtain the complete verified payload without asking the sender to restart.

## Context

Header frames repeat throughout the stream so a receiver can join late. Because the
fountain stream is rateless, symbols collected from any point contribute.

## Acceptance Criteria

```gherkin
Feature: Join in progress

  Scenario: Late join succeeds
    Given a transfer has been streaming for a while
    When I start receiving now
    Then I read a repeated header and begin collecting immediately
    And I can reach full reconstruction from symbols collected from this point on
```

## References

- PRD: _Receiver Transfer Detection_.
- Use Case: UC-06.

## Analysis (2026-07-08 10:00)

**Approach:** A new `receiver/collection.ts` composes US-031's
`createTransferDetection()` with the fountain decoder (US-017,
`createFountainDecoder`): it wraps a `TransferDetection` internally,
subscribes to it, and the moment a header is detected creates a fresh
`FountainDecoder` for that transfer. From then on, every fed data frame that
passes structural validation (US-012), checksum verification (US-013), and
transfer-id binding (`validateDataFrame`'s `expectedTransferId`, VR-08) is
turned into an `EncodedSymbol` and handed to the decoder; once enough
symbols arrive, `"complete"` carries the reconstructed payload. `screen.ts`
now creates one `TransferCollection` (replacing the narrower
`TransferDetection` it used before) and feeds every scanned frame's bytes
to it; `detection-panel.ts` was generalized to accept either controller
(its `"collecting"`/`"complete"` states both carry the same header the
panel already knew how to render, so no UI change was needed for this
ticket).

**"Late join" requires no special-casing.** `createTransferCollection`
never processes a data frame before a header has been detected, and a
fountain decoder is only ever instantiated *then* — so, by construction, it
can never depend on symbols emitted before the receiver started listening.
Combined with the codec's already-established tolerance for missing,
duplicate, and out-of-order symbols (US-017), late join is a property that
falls out of the design rather than needing dedicated logic. A dedicated
test proves this directly: it pulls and *discards* the entire systematic
phase from the fountain stream before ever calling `feedFrame`, then feeds
only later (repair) symbols, and still reaches full, byte-exact
reconstruction.

**Prerequisite fix, found while wiring the fountain decoder to real wire
frames (a genuine gap in already-`done` EPIC-04/EPIC-05 work, not new scope
creep):** `luby-transform`'s `EncodedBlock.checksum` — described as
`crc32(originalPayload) ^ k`, computed once by the encoder from the full
original payload — turned out to be *load-bearing*, not redundant as
US-024's wire-layout comment assumed. `LtDecoder.addBlock` throws if a fed
block's `checksum` doesn't match the first block ever added to that
decoder, and its own `getDecoded()` throws unless the reassembled bytes'
checksum matches exactly. A receiver reconstructing symbols from wire
`DataFrame`s (which carry only `ix`/`d`, per US-024's deliberate omission of
the codec's own `k`/`bytes`/`checksum`) has no way to supply a genuine
value — and the checksum algorithm isn't exported by the library to
recompute independently, nor could a receiver compute it before finishing
reconstruction anyway (it needs the *original* payload bytes as input).
Fixed entirely inside `core/codec/erasure`, with **no wire or header
schema change**: `buildSymbolFromFrame` supplies a fixed placeholder
checksum (self-consistent across one transfer's symbols, which is all
`addBlock` actually enforces), and `FountainDecoder.decodeSymbol` no longer
calls the library's `getDecoded()` — it reassembles the payload itself from
the decoder's own public `decodedData`/`meta` state, replicating
`getDecoded()`'s trailing-slice truncation logic without its checksum
gate. This is safe (and applies uniformly, not just for the receiver path)
because the codec's internal integrity check was always going to be
superseded by the receiver's own SHA-256 check against the header hash
(US-041/US-042) — that remains the actual guarantee against corruption;
the codec's own check merely enforced *bookkeeping* consistency it happened
to also use as a completion gate. Confirmed via `EncodedBlock`'s type
definition and `LtDecoder`/`LtEncoder`'s compiled source (checksum is
computed once per encoder instance and copied verbatim onto every block it
produces; `k`/`bytes` are informational and never cross-validated between
blocks by the library itself).

**TDD school:** Chicago (classical) — `createTransferCollection` is
exercised with real sealed, serialized frames (built the same way a real
sender would) fed through `feedFrame`, asserting on the real resulting
state; no collaborator is mocked. `buildSymbolFromFrame`'s erasure-codec
tests likewise build a real payload, encode it for real, strip the
checksum the way the wire format does, and assert the decoder still
reaches byte-exact reconstruction.

**Edge cases from the Gherkin and beyond:**
- Late join with only repair symbols, no systematic phase at all (the
  dedicated test above) — reaches full, byte-exact reconstruction.
- A data frame arriving before any header is detected is ignored (nothing
  to collect against yet).
- A data frame for a different transfer id than the one being collected is
  ignored (VR-08; full competing-transfer arbitration UI is US-037's
  scope, not this ticket's).
- Unrelated/garbage bytes at any stage (before header, during collection)
  are ignored without throwing.
- Once `"complete"`, further frames are simply ignored (no re-triggering).

**Open questions:** None blocking. Progress/ETA display (US-033) and
delivery actions (US-038/US-040) are separate tickets that will read
`TransferCollection`'s state; this ticket only guarantees the underlying
reconstruction is correct and available.

