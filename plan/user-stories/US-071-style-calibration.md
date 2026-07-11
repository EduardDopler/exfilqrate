# US-071: Style Calibration

**Status:** in-review

**Labels:** `user-story`, `epic: design`, `priority: could`, `area: ui`
**Epic:** EPIC-12
**Depends on:** US-067
**Blocks:** —

## Story

As a **user calibrating my devices**, I want a distinct, intuitive calibration
experience, so that the training sweep and its recommendation feel guided rather
than technical.

## Context

Calibration is a distinct activity from ordinary sending and receiving, and
deserves its own styling and a clear, guided flow on both the playing and
measuring sides. The exact presentation is still open; a minimal, coherent
version is acceptable first, with a more polished treatment later. It should make
starting, waiting, and reading the recommendation obvious, and clearly signal the
minimum time to let the sweep run before finishing.

## Acceptance Criteria

```gherkin
Feature: Calibration styling

  Scenario: Calibration reads as distinct
    Given the calibration surfaces on the Sender and Receiver sides
    When I view them
    Then they are visually distinct from ordinary send/receive and clearly a
      calibration activity

  Scenario: Guided flow
    Given I begin calibration
    When I play or measure the sweep
    Then starting, waiting, and finishing are intuitive, with the minimum run
      time clearly indicated

  Scenario: Recommendation is prominent
    Given a calibration result
    When it is ready
    Then the recommended configuration is presented prominently and clearly
```

## References

- PRD: _Calibration Requirements_, _Visual Design and Theming_.
- System Use Cases: SI-2.
- Use Cases: UC-08, UC-09.
- Related: US-045, US-046, US-049.

## Analysis (2026-07-11)

**Approach**: pure CSS (`src/app/styles/calibration.css`) plus one small,
additive markup change (a visible `<h2>Calibration</h2>` heading in both the
sender-side and receiver-side calibration panels, which previously only
carried an `aria-label` — invisible to sighted users, so "reads as distinct"
had no visual anchor at all before this ticket). Both panels already share
the exact class `calibration-panel` (an existing, unplanned convenience), so
one stylesheet styles both sides identically with zero duplication. Added one
new semantic token, `--color-calibration-accent` (a dedicated purple, not the
app's primary blue accent), to `tokens.css` — proportionate to the ticket's
"visually distinct from ordinary send/receive" requirement, which a shared
accent color can't satisfy on its own.

**Affected files**: `src/app/styles/calibration.css` (new),
`src/app/styles/tokens.css` (new accent token), `src/app/main.ts` (import),
`src/app/sender/ui/calibration-panel.ts` and
`src/app/receiver/ui/calibration-panel.ts` (heading element).

**TDD school**: not applicable (styling/markup-class only). Verified with the
full Vitest (406) and Playwright (81, unmodified — checked specifically that
`sender-calibration.spec.ts`/`receiver-calibration*.spec.ts`'s scoped
`page.getByRole("region", {name: "Calibration"})` locators still resolve;
they do, since the region's accessible name comes from `aria-label`, not the
new heading) suites, plus a manual visual check via the dev server.

**Edge cases from the Gherkin**: "reads as distinct" — the dashed border and
purple accent (heading, button, recommendation border) appear identically on
both the Sender's training-sequence panel and the Receiver's measurement
panel. "Guided flow" — Start/Finish buttons get the same prominent button
treatment as the primary Start transfer button elsewhere, and the "wait at
least Ns" sweep hint gets its own highlighted, left-bordered box so it reads
as the flow's key instruction rather than incidental text. "Recommendation is
prominent" — `.calibration-panel__recommendation` is styled as the single
largest, boldest, most bordered element in the panel (an error/`ERR_
NO_RELIABLE_CONFIG` outcome switches the same box to the danger color via its
existing `data-result` attribute, reusing the pattern already established
elsewhere in this codebase rather than inventing a new one).

**Open questions**: none blocking. Per the ticket's own framing ("a minimal
version is acceptable first, with polish later"), this is intentionally not
a final visual treatment.

## Follow-up fix (2026-07-11): calibration QR code too small

**User-reported issue**: displayed QR codes, including calibration's, were
too small to scan comfortably. Split `.calibration-panel__frame` (the
sender-side training-sequence QR) from `.calibration-panel__video` (the
receiver-side camera preview) — they had shared one small `min(60vw, 14rem)`
sizing rule, which made sense for the deliberately-small camera preview but
not for a QR code meant to be scanned. The training QR is now sized and
rendered identically to the main broadcast QR (US-069's `min(95vw, 34rem)`,
`image-rendering: pixelated`, and `core/codec/qr`'s new fixed 640px render
resolution), while the camera preview keeps its original small size.


