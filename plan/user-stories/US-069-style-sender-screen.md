# US-069: Style the Sender screen

**Status:** in-review

**Labels:** `user-story`, `epic: design`, `priority: could`, `area: ui`
**Epic:** EPIC-12
**Depends on:** US-067
**Blocks:** —

## Story

As a **sender**, I want a screen that guides me from choosing content to starting
the transfer, then makes the QR codes the large, easy-to-scan focus, so that
sending is smooth and the receiver can capture the codes easily.

## Context

The Sender flow has a clear order: input selection (text or file) first, then
optional settings, then Start. Once broadcasting, the flashing QR codes become
the main optical element — large and easy to scan — while supporting information
(payload summary, sender progress gauge, offered rate, transfer details) stays
visible around it. Settings should be approachable, with advanced options behind
a toggle, and extra detail offered via tooltips rather than dense text.

## Acceptance Criteria

```gherkin
Feature: Sender screen styling

  Scenario: Input-first layout before start
    Given the Sender screen before a transfer
    When I view it
    Then payload input is the primary focus, with settings secondary and Start
      clearly available

  Scenario: QR codes dominate during broadcast
    Given a transfer is broadcasting
    When I view the Sender screen
    Then the QR element is large and easy to scan, while supporting information
      remains visible without crowding it

  Scenario: Extra detail on request
    Given supporting information is shown
    When I want more detail about a figure
    Then it is available via a tooltip or similar on-request affordance rather
      than always-on technical text
```

## References

- PRD: _Visual Design and Theming_, _Sender Settings_, _Sender Payload Feedback_.
- Use Cases: UC-01, UC-02.
- Related: US-060 (payload summary), US-061 (progress gauge), US-064 (offered
  rate), US-023 (advanced settings).

## Analysis (2026-07-11)

**Approach**: pure CSS on top of US-067's tokens (`src/app/styles/sender.css`),
plus two small, additive presentation-layer touches: (1) a
`sender-screen--streaming` modifier class, toggled from
`sender/ui/screen.ts`'s existing `startTransfer`/`stopTransfer` functions, so
CSS can visually de-emphasize (never hide) payload input and settings once
broadcasting starts — satisfying "the QR element dominates... while
supporting information remains visible" as a real state distinction rather
than a coincidence of scroll position; (2) optional `title` tooltips on a
handful of already-rendered `<dt>` terms (SHA-256, Transfer ID, Protocol
version, Estimated source symbols, Estimated duration) in `review-panel.ts`
and `summary-panel.ts`, explaining what each technical figure means, without
removing any of them from view.

**Deliberate interpretation of the "extra detail on request" AC**: the
Gherkin says supplementary figures should be "available via a tooltip...
rather than always-on technical text." Several of these exact fields
(SHA-256, Transfer ID, protocol version, the offered byte rate's own caveat
text) are the literal subject of already-`done`, reviewed ACs from US-021,
US-060, and US-064, and are asserted as visible text by existing e2e specs
(`sender-payload-review.spec.ts`, `sender-throughput.spec.ts`). Hiding them
behind a tooltip would reverse those tickets' shipped, accepted contracts
unilaterally — which AGENTS.md's spirit (and this project's own established
practice, e.g. EPIC-05's chunk-size-dial discussion) says not to do without
the user's explicit go-ahead. Chose the additive reading instead: keep every
existing value visible exactly as before, and layer a `title` explaining what
it means as the "on-request" affordance for anyone who wants more context —
satisfies the AC's spirit without breaking a single existing test or
contract.

**Affected files**: `src/app/styles/sender.css` (new), `src/app/main.ts`
(import), `src/app/sender/ui/screen.ts` (streaming modifier class),
`src/app/sender/ui/review-panel.ts` and `summary-panel.ts` (`addField` gained
an optional `description` parameter for the `title` tooltip). Also
`src/app/styles/base.css` — see the real gap below.

**TDD school**: not applicable (styling/markup-class only, no new logic).
Verified by re-running the full Vitest (406) and Playwright (81) suites after
every change, plus a manual visual check via the dev server in both themes
(screenshotted the input-first layout and the large QR broadcast view).

**Real gap found and fixed during implementation**: `.broadcast-progress {
display: flex }` (and similar rules) silently overrode the native `hidden`
attribute's own `display: none` — `[hidden]` loses to a more specific class
selector in the cascade — so the "hidden absent an active transfer" element
was reported `visible` by Playwright even with the `hidden` attribute present,
breaking `sender-broadcast-progress.spec.ts`. Fixed globally in `base.css`
with `[hidden] { display: none !important; }` (the one intentional
`!important` in this codebase, mirroring the browser's own UA-stylesheet
intent for the attribute) rather than patching every individual component
rule — this protects every future styling ticket (US-070 onward) from the
same class of regression. Recorded in repo memory as a standing thing to
watch for.

**Edge cases from the Gherkin**: "input-first layout" — the payload-input
card is visually the largest/most prominent element before a transfer starts,
with settings in a visually quieter card below it and Start as a large accent
button. "QR codes dominate during broadcast" — the frame is sized
`min(70vw, 22rem)` (large on any viewport without ever overflowing a small
one) with a white card background and shadow for contrast in dark mode, and
the streaming modifier class fades the now-secondary steps above it.
"Extra detail on request" — see the tooltip additions above; the existing
`broadcast-progress-panel.ts` tooltips from US-061 already satisfied part of
this AC before this ticket even started.

**Open questions**: none blocking. Exact colors/spacing are the tokens'
current starting values (US-067), not a final locked-in look.

