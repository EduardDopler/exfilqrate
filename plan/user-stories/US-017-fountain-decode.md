# US-017: Decode a payload from a resilient symbol pool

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
