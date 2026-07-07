# US-024: Broadcast the barcode stream

**Labels:** `user-story`, `epic: sender`, `priority: must`, `area: ui`
**Epic:** EPIC-05
**Depends on:** US-016, US-021, US-022, US-002
**Blocks:** US-031

## Story

As a **sender**, I want to start flashing QR frames and keep streaming until I
stop, so that a receiver can collect enough symbols at its own pace.

## Context

The sender begins displaying barcode frames on start and continues streaming
until the user stops or aborts, never assuming the receiver is finished.

## Acceptance Criteria

```gherkin
Feature: Barcode broadcast

  Scenario: Start streaming
    Given a reviewed payload and chosen settings
    When I press Start Transfer
    Then a random 32-bit transfer ID is generated
    And QR frames (interleaved headers and data) begin rendering immediately

  Scenario: Continuous streaming
    Given a transfer is streaming
    When time passes
    Then frames keep rendering until I stop or abort
    And the sender never assumes the receiver has finished

  Scenario: Render timing
    Given the configured frame rate
    When frames render
    Then each frame renders within a display refresh budget
```

## References

- PRD: _Sender Transmission Behavior_.
- System Use Cases: SI-1 (`SYS-SI1-001`).
- Use Case: UC-01.

## Carry-forward notes (from EPIC-03/04 implementation)

This ticket owns wiring the fountain codec (`EncodedSymbol`, US-016) into the
data frame (`DataFrame`, US-012) and serializing it for QR. Two gaps were
deliberately deferred here:

- **Symbol identifier is an index *set*, not a scalar.** `luby-transform`
  identifies each symbol by an explicit `indices: number[]` (degree 1..K), not
  a single seed/index. US-012 shipped a placeholder `DataFrame.s: number`; this
  ticket must replace it with the source-index set now normative in SI-1
  (`ix`). Capture `symbol.indices` *before* feeding the decoder (the library
  mutates it in place) if any sender-side bookkeeping needs the original set.
- **Serialization is still provisional (US-013).** `serialize.ts` is a
  stand-in. Fix the real binary framing here against measured QR byte-mode
  capacity (ADR 5 preset table). The codec's native `blockToBinary` repeats
  `k`/`bytes`/`checksum` that are redundant with the header's `sym`/`sz` and
  the per-frame `c` — drop them to save scarce QR capacity. Per-frame overhead
  is variable and degree-dependent (4 B per index), which stresses the tightest
  presets (Reliable, 220 B) — verify high-degree repair symbols still fit.
