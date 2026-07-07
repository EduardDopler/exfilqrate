# US-016: Encode a payload into a fountain symbol stream

**Status:** in-review

**Labels:** `user-story`, `epic: codec`, `priority: must`, `area: core`
**Epic:** EPIC-04
**Depends on:** US-001, US-012
**Blocks:** US-024

## Story

As the **sender**, I want the payload split into source symbols and streamed as an
endless fountain of encoding symbols, so that the receiver can reconstruct from
any sufficient subset without acknowledgments.

## Context

The payload is split into `K` source symbols; the sender emits source symbols
first, then an endless stream of repair symbols.

## Acceptance Criteria

```gherkin
Feature: Fountain encoding

  Scenario: Endless symbol generation
    Given payload bytes and a symbol size
    When encoding starts
    Then K source symbols are produced first
    And repair symbols are generated indefinitely thereafter

  Scenario: Deterministic under a fixed seed
    Given a fixed input and seed sequence
    When encoding runs twice
    Then it produces identical symbols (for deterministic tests)
```

- Exposes an `encode(bytes): Generator<EncodedSymbol>`-style API.
- Supports text and binary payloads.

## References

- PRD: _Erasure Coding_.
- arc42: `05_building_block_view.adoc` (Fountain Erasure Codec).

## Analysis (2026-07-07 10:00)

**Approach:** Wrap the `luby-transform` library chosen in US-001/ADR 5 behind a
small `src/app/core/codec/erasure/` module, matching the Ubiquitous Language
("Symbol" = source or repair symbol) rather than leaking the library's own
`EncodedBlock` vocabulary everywhere. `createEncoder(data, sliceSize, false)`
is called with `compress: false`: EPIC-04's scope is the codec only, and
disabling the library's internal `pako` deflate keeps one source symbol's byte
size exactly equal to the caller's `symbolSize` (== a preset's fountain "chunk
size" from ADR 5), which downstream sender-side chunk-size planning (EPIC-05)
depends on. The library's decoder already tolerates non-deflate bytes (it
tries `inflate()`, catches, and falls back to the raw bytes with the same
checksum check), so turning compression off does not reduce US-017's
resilience.

`encode(payload, symbolSize)` returns a `Generator<EncodedSymbol>`: it first
yields exactly `k = ceil(payload.length / symbolSize)` systematic symbols via
sequential `encoder.createBlock([i])` calls (`i` from `0` to `k - 1`, one
source slice per symbol, matching the "source symbols first" AC), then
delegates to the library's `encoder.fountain()` generator, which never
terminates, for the repair phase.

**Affected files/modules:**
- `src/app/core/codec/erasure/index.ts` (new: `EncodedSymbol` type alias over
  the library's `EncodedBlock`, `encode()`).
- `src/app/core/codec/erasure/index.test.ts` (new).
- `package.json` / `pnpm-lock.yaml` (add `luby-transform` dependency, per
  US-001's decision).

**TDD school:** Chicago (classic/detroit) — state-based. The unit under test
is a pure encode function; assertions are on the actual yielded `EncodedSymbol`
values (indices, data bytes, counts), not on collaborator interactions. No
mocks are needed since `luby-transform` is the real, fast, in-memory
implementation being exercised directly (an integration-style unit test),
consistent with how `checksum.test.ts` exercises the real `crc32` module in
EPIC-03.

**Edge cases from the Gherkin:**
- *Endless symbol generation:* assert the first `k` yielded symbols are
  single-index systematic symbols with indices `0..k-1` in order, and that
  pulling substantially more than `k` symbols afterward never exhausts the
  generator (`done` is never `true`).
- *Deterministic under a fixed seed:* the library's `fountain()` repair phase
  uses unseeded `Math.random()` internally (documented risk in US-001/ADR 5),
  so exact repair-symbol equality across two runs cannot be asserted. The
  systematic phase, however, has no randomness (`createBlock` with a fixed,
  sequential index list is a pure XOR of exactly one slice), so determinism is
  verified there: encoding the same payload twice yields byte-identical
  systematic symbols both runs. Repair-phase behavior is instead covered by
  round-trip property tests in US-017 (encode → drop/duplicate/reorder →
  decode → original bytes), per the risk already recorded in US-001.
- Text and binary payloads: both are just `Uint8Array` to this module (the
  ingestion boundary already converts UTF-8 text to bytes per BR-002), so one
  parameterized test covers both without special-casing.
- A payload shorter than one `symbolSize` (`k === 1`): the single systematic
  symbol must still be produced, and `fountain()` must still generate further
  (degree-1, since `k === 1`) repair symbols indefinitely.

**Open questions:** None blocking. Whether `EncodedSymbol` should eventually
carry a discriminated `kind: "source" | "repair"` tag (Ubiquitous Language:
"Symbol... Source... Repair") is deferred to US-018 (progress reporting),
since it needs receiver-side context (whether a source index was ever
delivered directly), not just the sender-side `indices` array length.
