# US-061: Visual sender broadcast progress

**Status:** todo

**Labels:** `user-story`, `epic: feedback`, `priority: should`, `area: ui`
**Epic:** EPIC-11
**Depends on:** US-024, US-058
**Blocks:** —

## Story

As a **sender**, I want a mostly visual indicator of how the broadcast is
progressing, so that a non-technical user can tell at a glance that it is working
and cycling, without reading numbers.

## Context

A fountain stream is rateless and endless, so "all symbols shown" has no meaning
in the repair phase. Since US-058 the stream has a well-defined structure the
indicator can use honestly:

- `seq 0…k-1` is the **systematic pass** — each source symbol shown exactly once,
- `seq ≥ k` is the endless **repair** phase.

The primary element is visual: a gauge (for example a ring or bar) that fills as
the systematic pass completes, then switches to a subtle looping repair state
with an unobtrusive lap indicator. Numeric detail is optional and offered only on
request (for example a tooltip).

This indicator is explicitly **sender-side** and must be labelled so users do not
read it as receiver progress: the receiver needs `k + overhead` symbols and may
finish mid-lap or need several laps. It complements, and must not contradict, the
"receiver may be done" hint (US-026).

## Acceptance Criteria

```gherkin
Feature: Visual sender broadcast progress

  Scenario: Systematic pass fills the gauge
    Given a transfer is broadcasting
    When the systematic pass is displaying source symbols
    Then a visual gauge fills in proportion to the source symbols shown so far

  Scenario: Repair phase shows continued activity
    Given the systematic pass has completed
    When the repair phase continues broadcasting
    Then the gauge shows an ongoing, looping repair state with a lap indicator,
      rather than appearing stuck at full

  Scenario: Indicator is clearly sender-side
    Given the progress indicator is visible
    When I inspect it
    Then it is presented as sender-side broadcast progress, not as a measure of
      the receiver's completion

  Scenario: Reset on stop and restart
    Given a transfer has been broadcasting
    When I stop and start a new transfer
    Then the indicator resets to an empty systematic pass
```

## References

- PRD: _Sender Payload Feedback_, _Progress and ETA_.
- System Use Cases: SI-1 (systematic/repair stream structure).
- Use Cases: UC-01, UC-02, UC-03.
- Related: US-026 (receiver may be done), US-058 (seed-derived indices),
  US-024 (broadcast stream).
