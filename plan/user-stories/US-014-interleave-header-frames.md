# US-014: Interleave repeated header frames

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
