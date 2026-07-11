# US-072: Motion, success celebration, and accessibility

**Status:** in-review

**Labels:** `user-story`, `epic: design`, `priority: could`, `type: safety`, `area: ui`
**Epic:** EPIC-12
**Depends on:** US-067
**Blocks:** —

## Story

As a **user**, I want motion used tastefully, success to feel rewarding, and the
app to stay accessible and safe, so that the experience is delightful without
being harmful or hard to use.

## Context

This ticket owns the cross-cutting polish: a clear, fun success moment (for
example a celebratory animation) on a completed transfer; tasteful transitions;
and the accessibility and safety guarantees that motion introduces. The flashing
QR stream carries a photosensitivity risk (the flashing warning is already
required, US-029), so `prefers-reduced-motion` must be honoured throughout, and
celebratory motion must degrade gracefully. Focus states, contrast, and keyboard
operability must hold in both themes.

## Acceptance Criteria

```gherkin
Feature: Motion, celebration, and accessibility

  Scenario: Success feels rewarding
    Given a transfer completes successfully
    When the success state appears
    Then it is celebrated in a clear, fun, non-disruptive way

  Scenario: Reduced motion is honoured
    Given the user prefers reduced motion
    When any animation would play, including the success celebration
    Then motion is reduced or removed while the meaning is still conveyed

  Scenario: Accessible in both themes
    Given light and dark themes
    When I navigate by keyboard and read the content
    Then focus is visible, contrast is adequate, and controls are operable
```

## References

- PRD: _Accessibility_, _Flashing Safety_, _Visual Design and Theming_.
- Use Cases: UC-05, UC-06.
- Related: US-029 (flashing warning), US-036 (glyph-plus-colour grid),
  US-067 (foundations/theming).

## Analysis (2026-07-11)

**Approach**: consulted the `modern-web-guidance` skill's `accessibility`
guide (mandatory per AGENTS.md) for the keyboard/focus/contrast checklist,
then did a real, numeric WCAG contrast audit of every color token pairing
introduced in US-067–071 (computing relative luminance/contrast ratios by
hand for each), rather than eyeballing it — this surfaced one genuine,
previously-unnoticed failure (below). Added one small, reusable CSS keyframe
(`src/app/styles/motion.css`) for the success celebration, applied only to
the Receiver's verified state (the only success moment in the app today) and
scoped to `prefers-reduced-motion: no-preference` so it is fully absent, not
just fast, when reduced motion is preferred.

**Real gap found and fixed (contrast audit)**: `--color-accent-contrast` was
a single fixed `var(--color-white)` used as button text on `--color-accent`
in both themes. Computing the actual WCAG contrast ratios: light mode's
darker accent blue (`#2f6fe0`) reaches ~4.70:1 with white text (passes AA) but
only ~3.82:1 with dark text (fails AA); dark mode's lighter accent blue
(`#4f8cff`, chosen precisely so `light-dark()` still reads as "the same
accent" in both themes) is the reverse — only ~3.21:1 with white text (fails
the 4.5:1 AA minimum for normal text) but ~5.58:1 with dark text. A single
fixed contrast color could not pass AA in both themes simultaneously. Fixed
by making `--color-accent-contrast` itself theme-aware via `light-dark()`:
white text in light mode, near-black (`--color-gray-95`) text in dark mode —
now both themes clear AA. This affects every accent-colored button already
built by US-068–071 (mode selector, Start transfer, presets, New Transfer-
adjacent controls) with zero markup changes, since they all already reference
the token rather than a hard-coded color.

**Verified already-satisfied**: reduced motion — every `transition-duration`
across US-068–071's stylesheets already reads `var(--duration-*)`, which
US-067 already zeroes under `prefers-reduced-motion: reduce`; keyboard
focus — no stylesheet in this epic ever sets `outline: none`, so US-067's
global `:focus-visible` rule (added for exactly this reason) still applies
everywhere; touch targets and native semantics — every interactive control
added across EPIC-12 is a real `<button>`/`<input>`, never a styled `<div>`,
so no custom keyboard handling was ever needed.

**Affected files**: `src/app/styles/motion.css` (new, one keyframe),
`src/app/styles/receiver.css` (applies it to the verified state),
`src/app/styles/tokens.css` (theme-aware `--color-accent-contrast`),
`src/app/main.ts` (import), `e2e/motion-and-accessibility.spec.ts` (new).

**TDD school**: not applicable for the CSS itself (no new logic to unit
test). Added Playwright coverage specifically for this ticket's three ACs:
(1) duration tokens read as non-zero normally and exactly `0ms` under
`page.emulateMedia({reducedMotion:"reduce"})`; (2) a real keyboard-driven
(`Tab`, not `.focus()`) focus check confirms a visible `outline` in both
themes — note `.focus()` alone does not reliably trigger Chromium's
`:focus-visible` heuristic after a prior mouse interaction, so the test
drives every interaction via the keyboard to keep "input modality" consistent
and avoid a false pass/fail; (3) the accent button's resolved text/background
colors differ between themes (a regression guard for the contrast fix, not a
full contrast-ratio computation in-browser).

**Edge cases from the Gherkin**: "success feels rewarding" — the one-shot
scale/fade-in `celebrate-pop` keyframe on the verification card, layered on
top of US-070's already-distinct verified styling (thicker success-colored
border, checkmark). "Reduced motion is honoured" — the animation is entirely
absent (not merely instant) under `prefers-reduced-motion: reduce`, and the
same meaning (success color, checkmark, "Verified" text) is conveyed either
way. "Accessible in both themes" — the contrast fix above, plus confirming
focus visibility and keyboard operability hold with no per-theme exceptions.

**Open questions**: none blocking. Did not chase every conceivable contrast
pairing exhaustively (e.g. the calibration accent's border-only uses, which
don't carry text-on-background contrast requirements the same way) — focused
the numeric audit on pairings that actually carry body/button text, per
WCAG's own scope.

