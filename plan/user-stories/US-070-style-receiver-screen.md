# US-070: Style the Receiver screen

**Status:** in-review

**Labels:** `user-story`, `epic: design`, `priority: could`, `area: ui`
**Epic:** EPIC-12
**Depends on:** US-067
**Blocks:** —

## Story

As a **receiver**, I want a screen that keeps the camera preview small and makes
progress the focus while receiving, then makes the received data the focus once
it succeeds, so that I always look at what matters most.

## Context

The receiver's camera preview need not be large. While receiving, the dominant
element is transfer progress (the grid, gauge, ETA, and decoded rate) plus
optional detail. On success — and once the camera is released (US-065) — the
dominant element becomes the received file or text and its interaction controls
(download, copy). Success must read as clearly successful and feel fun.

## Acceptance Criteria

```gherkin
Feature: Receiver screen styling

  Scenario: Progress-first while receiving
    Given a transfer is being received
    When I view the Receiver screen
    Then the camera preview is small and transfer progress is the dominant
      element

  Scenario: Result-first on success
    Given a transfer has succeeded
    When I view the Receiver screen
    Then the received text or file and its interaction controls are the dominant
      elements

  Scenario: Success feels clear and fun
    Given a transfer succeeds
    When the success state appears
    Then it is unmistakably a success and presented in a delightful way
```

## References

- PRD: _Visual Design and Theming_, _Delivery and Interaction_, _Progress and
  ETA_.
- Use Cases: UC-05, UC-06.
- Related: US-036 (progress grid), US-033 (progress/ETA), US-064 (decoded rate),
  US-065 (camera release), US-072 (success celebration).

## Analysis (2026-07-11)

**Approach**: pure CSS (`src/app/styles/receiver.css`) on top of US-067's
tokens, plus a `receiver-screen--verified` modifier class toggled from
`receiver/ui/screen.ts` (mirroring US-069's sender streaming-modifier
pattern) so CSS can distinguish "receiving" from "succeeded" as a real state,
not just document order. Also added BEM container classes (`transfer-
detection`, `protocol-compatibility`, `progress-panel`, `partial-text-
preview`, `conflict-prompt`, `aiming-guidance`, `verification`, `delivery`) to
eight existing panel modules that previously only set `role`/`aria-label` on
their container — purely additive styling hooks, no behavior change, and
consistent with the BEM convention the design brief already documented for
every panel's *children*.

**Affected files**: `src/app/styles/receiver.css` (new), `src/app/main.ts`
(import), `src/app/receiver/ui/screen.ts` (verified modifier class),
`src/app/receiver/ui/detection-panel.ts`, `progress-panel.ts`, `partial-text-
panel.ts`, `conflict-panel.ts`, `compatibility-panel.ts`, `aiming-panel.ts`,
`verification-panel.ts`, `delivery-panel.ts` (one-line class addition each).

**TDD school**: not applicable (styling/markup-class only). Verified with the
full Vitest (406) and Playwright (81, unmodified) suites, plus a manual visual
check via the dev server (camera access isn't available in this sandboxed
browser check, so the in-progress/verified states were confirmed structurally
via the existing recorded-fixture e2e tests — `receiver-delivery.spec.ts`,
`recorded-fixtures.spec.ts` — passing unchanged, and the shell/card layout was
confirmed visually).

**Edge cases from the Gherkin**: "progress-first while receiving" — the
camera preview is capped at `min(60vw, 12rem)` while `.progress-panel__
percentage` uses the largest body text size in the app (`--font-size-xl`,
bold) so it reads as the dominant figure; the binary progress grid gets its
own bordered card with generously sized glyph cells. "Result-first on
success" — `.receiver-screen--verified` fades the now-secondary detection/
progress/grid/throughput/aiming cards (same de-emphasis technique as US-069's
sender streaming state) while giving `.verification`/`.delivery` a thicker
success-colored border and raised surface background, so they visually
overtake everything else once verified. "Success feels clear and fun" — a
checkmark (`::before { content: "✓ " }`) plus the success color and larger
text on the verified status line makes it unmistakable; the fuller
celebratory motion (the ticket's "fun" aspect beyond color/iconography) is
intentionally left to US-072, which owns motion/animation and must also
handle `prefers-reduced-motion` for it — adding an animation here without
that reduced-motion handling would create an accessibility gap this ticket
isn't scoped to close.

**Open questions**: none blocking. Deferred the animated "celebration" to
US-072 by design (see above), not an oversight.

