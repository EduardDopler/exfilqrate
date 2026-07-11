# US-068: Style the app shell and mode selection

**Status:** in-review

**Labels:** `user-story`, `epic: design`, `priority: could`, `area: ui`
**Epic:** EPIC-12
**Depends on:** US-067
**Blocks:** —

## Story

As a **user opening the app**, I want a clear, welcoming shell and an obvious way
to choose Sender or Receiver, so that I immediately understand what the app does
and how to begin.

## Context

The shell hosts the app title, mode selection, the New Transfer action, the
update prompt, and the diagnostics disclosure. Mode selection is the first
decision a user makes and should be visually prominent and easy, favouring visual
cues over technical text. The diagnostics and update elements should be present
but unobtrusive.

## Acceptance Criteria

```gherkin
Feature: App shell styling

  Scenario: Mode choice is clear
    Given the app is opened
    When I view the shell
    Then choosing Sender or Receiver is visually prominent and easy to understand

  Scenario: Secondary actions are unobtrusive
    Given the shell
    When New Transfer, the update prompt, or diagnostics are present
    Then they are available but do not compete with the primary content

  Scenario: Shell adapts to theme and viewport
    Given the styled shell
    When the theme or viewport changes
    Then the shell remains coherent in light and dark modes and on small screens
```

## References

- PRD: _Visual Design and Theming_, _Operation Mode Selection_.
- Related: US-006 (mode selection), US-009 (New Transfer), US-050 (diagnostics).

## Analysis (2026-07-11)

**Approach**: pure CSS/presentation-layer change, built entirely on US-067's
tokens — no `core/`, `sender/`, or `receiver/` logic touched. Restructured
`main.ts`'s shell markup into a `<header class="app-shell__header">` (title +
mode selector, the shell's one primary decision) and a separate
`.app-shell__toolbar` row (New Transfer, theme toggle, update prompt,
diagnostics) so the AC's "primary vs. secondary" distinction is a real DOM/CSS
split, not just a visual suggestion. Added small static inline SVG icons to
the Sender/Receiver buttons (arrow-out / arrow-in) so mode choice leans on a
visual cue, not text alone, per the PRD's "favour visuals over technical
text." Consulted `modern-web-guidance` (already retrieved for US-067; the same
`css` guide's tiered-token and responsive-design sections applied here, no new
retrieval needed).

**Affected files**: `src/app/ui/index.ts` (added classes + icons to
`renderModeSelector`/`renderNewTransferAction`/`renderUpdateAction` — the
existing presentation modules, no new ones needed), `src/app/main.ts`
(header/toolbar restructuring), new `src/app/styles/shell.css` (imported from
`main.ts`).

**TDD school**: not applicable in the Vitest/Playwright sense — no new
logic, only markup/class additions to already-tested presentation code and a
pure CSS file. Verified the two behavior-relevant regressions to guard
against explicitly: (1) the full Vitest suite (406 tests) and (2) the full
Playwright suite (81 tests, unmodified) both stay green, confirming the
restructuring didn't change any existing accessible name, role, or `hidden`
state that other tickets' e2e specs depend on. Also did a manual visual check
in the running dev server (light and dark) since this ticket's ACs are
inherently visual/subjective in a way no automated assertion fully captures.

**Edge cases from the Gherkin**: "mode choice is clear" — large bordered
buttons with an icon, a filled accent background once selected, satisfy this
without any new test (existing `mode-selection.spec.ts` already asserts the
underlying `aria-pressed` state this styling reflects). "Secondary actions are
unobtrusive" — the toolbar row uses muted text-only buttons (no border chrome
until hover/focus) at a smaller font size, deliberately visually subordinate
to the mode selector. "Shell adapts to theme and viewport" — every color
comes from `tokens.css` (verified via the dev server in both themes); a
`max-width: 30rem` breakpoint stacks the mode buttons vertically for narrow
viewports rather than letting them overflow or shrink illegibly.

**Open questions**: none. Icon choice (simple arrow glyphs) is a placeholder
visual, not a final design decision — consistent with EPIC-12 being
deliberately stubbed; a later design pass may swap them for something more
polished without needing to revisit this ticket's structure.

## Follow-up fix (2026-07-11): color visible before any mode is selected

**User-reported issue**: "I can see a layout, but no colors." Investigated by
starting the dev server and inspecting computed styles directly — every
`light-dark()` token was confirmed resolving correctly in both light and dark,
system-default and pinned (verified programmatically, not just visually), and
all seven stylesheets were loading with no errors. The real, narrower gap:
before any mode is selected, literally nothing on screen carries an accent
color — the mode-selector icons matched the neutral text color, and no other
accent-bearing element (a selected preset, the calibration border, etc.) is
in view yet — so the very first screen reads as entirely gray/white/black,
which is a legitimate "looks unstyled" complaint even though every token was
functioning correctly.

**Fix**: `.mode-selector__icon` now always uses `var(--color-accent)`
regardless of selection state (previously it only inherited the button's
neutral text color until `.selected`), switching to
`var(--color-accent-contrast)` once selected to stay readable against the
now-filled accent background. This gives the shell a visible splash of brand
color on first load without waiting for an interaction. Verified via a fresh
screenshot in both light and (system-preferred) dark mode. Full suite
(406 unit, `tsc --noEmit`, prettier, 84 e2e) stayed green.

## Follow-up fix (2026-07-11): theme toggle and diagnostics moved to a footer

**User request**: move the theme toggle and About/Diagnostics into a footer
that sits at the very end of the page — pinned to the bottom of the viewport
when the page's content is short, but in normal document flow (revealed only
by scrolling) once it isn't, rather than fixed/sticky.

**Fix**: restructured `main.ts`'s shell markup into `<main class="app-shell__
main">` (heading, mode selector, the New-Transfer/update toolbar, and both
screens) followed by a sibling `<footer class="app-shell__footer">` (theme
toggle, diagnostics). `shell.css`'s `.app-shell` is now `min-block-size:
100dvh; display:flex; flex-direction:column`, with `.app-shell__main` set to
`flex: 1 0 auto` — the classic CSS "sticky footer" pattern: `main` grows to
fill any leftover viewport height, pushing the footer to the bottom when
content is short, while a naturally taller `main` just pushes the footer
below the fold with no special positioning at all, satisfying both halves of
the request with the same, position-free layout. New Transfer and the update
prompt stay in the header's toolbar (transfer-relevant actions), separate
from the newly diagnostic-only footer. Verified visually (screenshot shows
the footer flush against the viewport bottom on an empty page) and via the
full suite (406 unit, `tsc --noEmit`, prettier, 84 e2e — `diagnostics-
versions.spec.ts`'s class-based locators needed no changes since `renderDiagnostics`'s
own markup/classes are untouched, only its container's parent moved).


