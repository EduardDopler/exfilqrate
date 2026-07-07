# US-017: Decode a payload from a resilient symbol pool

**Status:** in-review

**Labels:** `user-story`, `epic: codec`, `priority: must`, `area: core`
**Epic:** EPIC-04
**Depends on:** US-016, US-013
**Blocks:** US-042

## Story

As the **receiver**, I want to reconstruct the payload from an unordered symbol
pool, so that dropped, duplicate, or out-of-order frames never make the transfer
impossible.

## Context

Reconstruction completes once `N ≥ K·(1 + θ)` independent symbols are collected,
with θ ∈ [0.05, 0.10].

## Acceptance Criteria

```gherkin
Feature: Fountain decoding

  Scenario: Reconstruct from a sufficient subset
    Given enough independent symbols have been collected
    When decoding runs
    Then the original payload bytes are reconstructed exactly

  Scenario: Resilient to missing, duplicate, and out-of-order symbols
    Given symbols arrive out of order, with gaps and duplicates
    When they are fed to the decoder
    Then duplicates are ignored, gaps tolerated, and order does not matter

  Scenario: Deterministic unit tests
    Given a fixed symbol set
    When decoding runs
    Then the result is deterministic
```

- Exposes a `decodeSymbol(symbol): ReconstructionStatus`-style API.

## References

- PRD: _Erasure Coding_.
- arc42: `04_solution_strategy.adoc` (Fountain Design).

## Analysis (2026-07-07 10:30)

**Approach:** Add a `createFountainDecoder()` factory to
`src/app/core/codec/erasure/` (same module as US-016's `encode`), mirroring
the `createAppState()`-style "factory returns an object with methods"
convention already used elsewhere in `core/`. Internally it holds one
long-lived `luby-transform` `LtDecoder` (via `createDecoder()`) and exposes a
single `decodeSymbol(symbol: EncodedSymbol): ReconstructionStatus` method, per
the ticket's own API shape. `LtDecoder.addBlock()` already implements exactly
the resilience the AC asks for — it de-duplicates by sorted-indices key,
accepts blocks in any order, and algebraically substitutes newly solved source
slices into pending repair blocks — so `decodeSymbol` is a thin, stateful
adapter: call `addBlock`, and once it reports every source slice solved, call
`getDecoded()` once to materialize the payload bytes.

**Affected files/modules:**
- `src/app/core/codec/erasure/index.ts` (add `ReconstructionStatus`,
  `createFountainDecoder`).
- `src/app/core/codec/erasure/index.test.ts` (add decode test cases).

**TDD school:** Chicago (state-based), continuing US-016's choice — round-trip
assertions against the real `luby-transform` decoder (encode → perturb the
symbol sequence → decode → compare bytes), per the round-trip-not-snapshot
testing approach the US-001 spike already flagged as necessary.

**Edge cases from the Gherkin:**
- *Reconstruct from a sufficient subset:* feed exactly the `k` systematic
  symbols from US-016's `encode()` and confirm `decodeSymbol` reports
  `complete: true` with the original bytes on the last one.
- *Resilient to missing, duplicate, and out-of-order symbols:* drop some
  systematic symbols, replace the gap with repair symbols pulled from the same
  generator (`N ≥ k·(1 + θ)` total), duplicate a few entries, and shuffle the
  feed order; assert reconstruction still completes with byte-identical
  output regardless of order, and that feeding an already-seen symbol again
  after completion does not throw or change the outcome.
- *Deterministic unit tests:* feed the exact same fixed list of symbols (a
  literal array of pre-generated `EncodedSymbol` values, not a live generator)
  into two independent decoders and assert identical results; `LtDecoder`
  itself has no internal randomness, so this holds without needing a seeded
  RNG.
- A single-symbol payload (`k === 1`): the lone systematic symbol alone must
  already satisfy `complete: true` (no repair symbols required to reconstruct
  a payload that fits in one slice).

**Open questions:** None blocking. Distinguishing *which* source indices were
recovered directly (blue) versus reconstructed via repair (green) for the
progress grid is US-018's concern, not this ticket's; `decodeSymbol` here only
reports transfer-level completion and the final payload.

**Implementation note:** a fixed-size repair-symbol sample occasionally lacks
a solvable combination for the dropped indices (the fountain's degree
distribution is randomized, so this is expected fountain-coding behavior, not
a decoder defect). The resilience test tops up with further repair symbols
from the same endless generator until reconstruction completes, matching how
a real receiver just keeps listening, rather than asserting success from one
fixed-size sample.
