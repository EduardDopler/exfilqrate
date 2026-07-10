# US-061: Visual sender broadcast progress

**Status:** in-review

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

## Analysis (2026-07-10)

**Approach.** Pure logic in `sender/broadcast-progress.ts`
(`createBroadcastProgressTracker`): `recordDataFrame(seq, k)` classifies
`seq < k` as systematic (fills a `fraction` gauge) and `seq >= k` as repair,
reporting a 1-based `lap` (`floor(repairIndex / k) + 1`) and a cycling
`lapFraction` within the lap. Reusing `k` itself as one lap's length is a
deliberate, documented, non-normative choice (the PRD/spec gives no lap
length for an inherently endless stream) — it keeps a lap's rough duration
comparable to the systematic pass, avoiding a lap that flickers too fast or
drags on unobservably. Presentation (`ui/broadcast-progress-panel.ts`) is a
primary `<progress>` for the systematic fraction (stays at 1 once the
systematic pass ends, never reverting) plus a small secondary `<progress>` +
text label for the repair lap, shown only once the repair phase begins —
satisfying "ongoing, looping ... rather than appearing stuck at full"
concretely: the primary gauge is honestly full, and the secondary one
visibly keeps moving. The whole gauge carries
`aria-label="Sender broadcast progress (not the receiver's progress)"`,
satisfying the "clearly sender-side" scenario structurally, not just via
nearby prose.

**DRY refactor alongside this ticket**: the `k` formula
(`ceil(byteSize / chunkSize)`, at least 1) already existed twice
(`broadcast.ts`'s `createFrameStream`, US-060's `summary.ts`) and this
ticket needed it a third time in `ui/broadcast-view.ts` to feed the
tracker. Extracted it once as `sourceSymbolCount` in `settings.ts` (next to
`deriveChunkSize`, which it wraps) and pointed all three call sites at it —
a behavior-preserving refactor (all existing `broadcast.test.ts` and
`summary.test.ts` assertions passed unmodified), so the three surfaces can
never disagree about `k` for the same settings.

**Wiring.** `broadcast-view.ts` creates one tracker per `createBroadcastView()`
instance, resets it in `stop()` (also called at the start of `start()`,
so a restart always begins from an empty systematic pass — the ticket's own
"reset on stop and restart" scenario), and calls `recordDataFrame` for every
dequeued `DataFrame` (not header frames) right before attempting to render
it. Recording at dequeue time rather than after a successful `renderQrFrame`
is a deliberate simplification: a frame that fails to encode is now an
extremely rare edge case (chunk size is derived to fit the chosen QR
capacity exactly, US-057), so the tiny discrepancy this could introduce
isn't worth threading the tracker call through the async `.then()` chain.

**TDD school: Chicago.** `broadcast-progress.test.ts` drives the real
tracker end to end (no mocks) across systematic fills, the systematic→repair
transition, multiple lap rollovers, and reset — including an explicit
"never appears stuck" assertion (every repair-phase snapshot in a run is
genuinely distinct).

**Edge cases from the Gherkin.** All four scenarios have both a unit test
(`broadcast-progress.test.ts`) and an e2e counterpart
(`e2e/sender-broadcast-progress.spec.ts`, using the Reliable preset with a
500-byte payload so the systematic pass spans several real frames instead of
completing on the very first one): fills proportionally, shows a looping
repair lap once the systematic pass completes, is labelled sender-side via
`aria-label`, and resets to an empty gauge on stop/restart.

**Open questions.** None — the gauge's exact visual treatment (ring vs. bar,
colors, animation) is explicitly out of this epic's scope (EPIC-12 dresses
it); this ticket only establishes the semantic structure (`<progress>` +
labelled group) and the values driving it.
