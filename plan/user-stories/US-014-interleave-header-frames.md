# US-014: Interleave repeated header frames

**Status:** in-review

**Labels:** `user-story`, `epic: protocol`, `priority: must`, `area: core`
**Epic:** EPIC-03
**Depends on:** US-011
**Blocks:** US-032

## Story

As a **late-joining receiver**, I want header frames repeated throughout the
stream, so that I can read metadata and start collecting even if I arrive after
the transfer began.

## Context

The system interleaves a header frame every `N` frames, where `N` is the header
interval setting.

## Acceptance Criteria

```gherkin
Feature: Header interleaving

  Scenario: Headers repeat at the configured interval
    Given a transfer is streaming with header interval N
    When frames are emitted
    Then a header frame appears at least every N frames

  Scenario: Late join reads a repeated header
    Given a transfer has streamed for some time
    When a receiver starts and decodes a repeated header
    Then it reads full metadata and begins collecting without an accept step
```

## References

- System Use Cases: SI-1 (`SYS-SI1-002`).
- PRD: _Sender Transmission Behavior_, _Receiver Transfer Detection_.
- arc42: `04_solution_strategy.adoc` (Interleaved Header Frames).

## Analysis (2026-07-07 10:10)

**Approach.** Add `src/app/core/protocol/interleave.ts` with a single pure
function, `interleaveHeaderFrames(header, dataFrames, headerInterval)`, that
returns a new array with `header` inserted before the first data frame and
again after every `headerInterval`-th data frame. Emitting a header at position
0 (rather than only after `N` data frames) matters for the "late join reads a
repeated header" scenario: `SYS-SI1-002` only requires "at least every N
frames," and starting with a header gives the earliest possible joiner (and
every window of `N` consecutive frames thereafter) a header without waiting a
full interval. This is deliberately a pure scheduling function over an
already-built array of data frames, not a stream/generator — the sender's
actual frame-by-frame emission loop (reading from the fountain encoder as it
produces symbols) is out of scope until EPIC-05 wires the codec and QR
rendering together; this ticket only fixes the interleaving *rule* SI-1
requires, reusable by whatever emission loop EPIC-05 builds.

**Affected files.** New `src/app/core/protocol/interleave.ts` and
`interleave.test.ts`; barrel `index.ts` updated.

**TDD school.** Chicago — pure function over arrays, asserted with real
`HeaderFrame`/`DataFrame` values.

**Edge cases from the Gherkin / SYS-SI1-002.**
- `headerInterval` of `1` (a header before every single data frame).
- `dataFrames` shorter than `headerInterval` (still gets exactly one leading
  header).
- Empty `dataFrames` array (still returns just the header, so a sender with
  nothing to send yet still announces itself).
- Non-positive or non-integer `headerInterval` rejected (invalid configuration
  should fail fast rather than loop forever or silently misbehave).
- Verifying "at least every N frames" as a scan over every window of length N
  in the output, not just a spot check at one offset.

**Open questions.** None.
