# US-018: Report codec progress for the progress grid

**Status:** in-review

**Labels:** `user-story`, `epic: codec`, `priority: should`, `area: core`
**Epic:** EPIC-04
**Depends on:** US-017
**Blocks:** US-033, US-036

## Story

As the **receiver UI**, I want the codec to report progress and distinguish
directly received from reconstructed symbols, so that I can drive the progress bar
and the color-coded grid.

## Context

The codec must support receiver progress reporting and, where the mode allows,
distinguish directly received (blue) from reconstructed (green) symbols.

## Acceptance Criteria

```gherkin
Feature: Codec progress reporting

  Scenario: Progress fraction available
    Given symbols are being collected
    When progress is queried
    Then the fraction of the payload recoverable so far is reported

  Scenario: Symbol origin distinguished
    Given a systematic coding mode
    When a source symbol is received directly versus reconstructed via repair
    Then each symbol's origin is reported for grid coloring

  Scenario: Graceful degradation
    Given a non-systematic mode
    When progress is reported
    Then it degrades to grey/green (missing/recovered) only
```

## References

- PRD: _Progress Visualization_.
- arc42: `05_building_block_view.adoc` (UI Rendering Core grid mapping).

## Analysis (2026-07-07 11:00)

**Approach:** Extend `FountainDecoder` (US-017) with a `progress():
ProgressSnapshot` method rather than adding a parallel API, since progress is
inherent decoder state, not a separate concern. `ProgressSnapshot` carries a
`fraction` (`decodedCount / k`, `0` before the first symbol establishes `k`)
and an `origins: readonly SymbolOrigin[]` array, one entry per source index,
each `"missing" | "direct" | "reconstructed"` — this maps directly onto the
Binary Progress Grid's grey/blue/green in arc42 `08_concepts.adoc`.

Origin is determined per `decodeSymbol` call, not by inspecting
`luby-transform`'s internal block bookkeeping after the fact: capture
`symbol.indices.length` *before* calling `decoder.addBlock(symbol)` (the
library mutates a block's `indices` array in place as it algebraically
eliminates already-solved indices, so the pre-call length is the only
reliable record of "was this fed as a direct single-index symbol or a
multi-index repair symbol"). After `addBlock` runs, diff `decoder.decodedData`
against the previously recorded origins: any index that just transitioned
from `undefined` to solved is marked `"direct"` if the fed symbol's original
degree was `1`, else `"reconstructed"`. A single `decodeSymbol` call can
resolve more than one index at once (an algebraic cascade unlocked by one
repair symbol), and every index resolved in that call shares the same origin
tag.

This design makes the "graceful degradation" scenario fall out for free,
with no special-casing: if a caller never feeds a degree-1 (systematic)
symbol — e.g. joining late and only ever receiving repair symbols — no index
can ever be marked `"direct"`; `origins` naturally only ever contains
`"missing"`/`"reconstructed"`, matching "degrades to grey/green only".

**Affected files/modules:**
- `src/app/core/codec/erasure/index.ts` (add `SymbolOrigin`,
  `ProgressSnapshot`, `progress()` on `FountainDecoder`).
- `src/app/core/codec/erasure/index.test.ts` (add progress test cases).

**TDD school:** Chicago (state-based), continuing US-016/US-017 — assertions
on the real `fraction`/`origins` values returned after feeding real symbols
through the real `luby-transform` decoder.

**Edge cases from the Gherkin:**
- *Progress fraction available:* query `progress()` after each of several
  symbols and assert `fraction` is monotonically non-decreasing and reaches
  `1` exactly when `decodeSymbol` reports `complete: true`.
- *Symbol origin distinguished:* feed the systematic (direct) symbols for a
  few indices, then a repair symbol that reconstructs a still-missing index;
  assert the directly-fed indices show `"direct"` and the index solved only
  via the repair symbol shows `"reconstructed"`.
- *Graceful degradation:* decode using only repair symbols (skip the
  systematic phase entirely) until complete; assert `origins` contains only
  `"missing"` and `"reconstructed"` values, never `"direct"`.
- Before any symbol has been fed (`k` unknown yet): `progress()` must not
  throw — it reports `fraction: 0` and an empty `origins` array.

**Open questions:** None blocking.

**Implementation note:** `luby-transform`'s degree distribution (`ρ(1) =
1/k`) means the *repair* phase can, by chance, draw a degree-1 block too — a
genuine direct observation of a source slice, not a bug. Origin is therefore
correctly `"direct"` for *any* degree-1 block regardless of which phase
produced it; tests that specifically want to exercise the reconstructed-only
path filter out incidental degree-1 draws rather than asserting the fountain
phase alone (systematic-phase-skipped) never produces one.
