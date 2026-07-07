# EPIC-04: Fountain Erasure Coding Engine

**Status:** in-review

**Labels:** `epic`, `epic: codec`, `priority: must`

## Summary

Implement (or integrate) the fountain-style erasure codec that turns payload
bytes into an endless stream of encoding symbols and reconstructs the payload
from any sufficient subset. The codec is the reliability core of the one-way
channel.

## Goal

Enable interruption-tolerant, acknowledgment-free transfer that tolerates
dropped, duplicate, and out-of-order symbols.

## Scope

- Encode payload into `K` source symbols and stream repair symbols.
- Decode from an unordered symbol pool once `N ≥ K·(1 + θ)` is reached.
- Handle missing, duplicate, and out-of-order symbols deterministically.
- Report reconstruction progress, distinguishing directly received from
  reconstructed symbols where the mode supports it.

## Out of Scope

- Frame serialization (EPIC-03).
- QR rendering (EPIC-05).

## Dependencies

- Depends on: EPIC-01 (codec selection), EPIC-03 (symbol/frame boundaries).
- Blocks: EPIC-05, EPIC-06, EPIC-07.

## Child User Stories

- US-016 Encode a payload into a fountain symbol stream
- US-017 Decode a payload from a resilient symbol pool
- US-018 Report codec progress for the progress grid

## References

- PRD: _Erasure Coding_.
- arc42: `04_solution_strategy.adoc` (Fountain Design),
  `05_building_block_view.adoc` (Fountain Erasure Codec).
