# US-016: Encode a payload into a fountain symbol stream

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
