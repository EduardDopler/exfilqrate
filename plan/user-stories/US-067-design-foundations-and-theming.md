# US-067: Design foundations, tokens, and light/dark theming

**Status:** in-review

**Labels:** `user-story`, `epic: design`, `priority: should`, `area: ui`
**Epic:** EPIC-12
**Depends on:** US-066
**Blocks:** US-068, US-069, US-070, US-071, US-072

## Story

As a **user**, I want the app to have a consistent visual language with light and
dark modes, so that it looks finished and is comfortable to use in any lighting.

## Context

Foundations come before per-screen styling. This ticket defines the design tokens
— colour, typography, spacing, radius, elevation, and motion — as CSS custom
properties, and wires **mandatory** light and dark themes that follow the system
preference and can be toggled. It is intentionally a foundation, not a final look:
concrete values may be refined by the later design pass, but the token structure
and theming mechanism are established here.

Contrast and reduced-motion are first-class: tokens must meet contrast targets in
both themes, and a reduced-motion path must exist for later screens to honour.

## Acceptance Criteria

```gherkin
Feature: Design foundations and theming

  Scenario: Tokens drive the styling
    Given the foundation styles
    When a screen is styled
    Then it uses shared tokens for colour, typography, spacing, and radius rather
      than ad hoc values

  Scenario: Light and dark modes both work
    Given the app
    When the system prefers dark, or the user toggles the theme
    Then the app renders a coherent light or dark theme with adequate contrast

  Scenario: Theme choice is respected
    Given a theme toggle
    When I choose a theme
    Then that choice is applied consistently across all screens
```

## References

- PRD: _Visual Design and Theming_, _Accessibility_.
- Skill: `modern-web-guidance`.
- Related: US-066 (design brief), US-072 (motion and accessibility).

## Analysis (2026-07-11)

**Approach**: consulted the `modern-web-guidance` skill first (mandatory per
AGENTS.md), retrieving its `dark-mode` and `css` guides. Followed its
recommended mechanism exactly: `color-scheme: light dark` as the default,
`light-dark()` for every color token, a JS-driven override that updates
`<meta name="color-scheme">`'s `content` (not an `<html>` class, since no
non-color branching is needed yet), `localStorage` persistence, a live
`matchMedia` listener for in-session system changes, and — critically — the
skill's explicit two-state toggle guidance ("system" vs. "the opposite pinned
scheme," never a three-way system/light/dark picker, since two of three
options always look identical and users can't meaningfully pre-commit to a
preference for a problem they don't have yet).

**Affected files/modules**: `src/app/core/theme/index.ts` (new — the
controller plus two pure functions, `computeEffectiveScheme`/
`toggleOverride`), `src/app/ui/theme-toggle.ts` (new — presentation),
`src/app/styles/tokens.css` (new — two-tier design tokens: literal + semantic
`light-dark()` aliases, plus the `prefers-reduced-motion` duration override
US-072 will consume), `src/app/styles/base.css` (new — global reset/base
element styles built from tokens), `src/app/index.html` (added
`<meta name="color-scheme">`, two media-queried `<meta name="theme-color">`
tags, and a synchronous inline FOUC-prevention script), `src/app/main.ts`
(imports the two stylesheets, wires the theme toggle button in the shell
alongside the mode selector).

**TDD school**: Chicago school for the two pure functions
(`computeEffectiveScheme`, `toggleOverride`) in `core/theme/index.test.ts` —
same "extract the pure decision logic, unit-test that, leave the
DOM/`localStorage`/`matchMedia`-wiring untested by Vitest" split this
codebase already uses for `core/pwa`'s `shouldOfferUpdate` and
`core/media`/`core/codec/qr`. The controller itself and the toggle button are
covered by a new `e2e/theme-toggle.spec.ts` (default-follows-system, pins
opposite on toggle plus a real rendered-background assertion, persists across
reload, and stays pinned through a subsequent system-preference change).

**Edge cases from the Gherkin**: "tokens drive the styling" is satisfied
structurally (every color in `base.css` is a token reference, none hard-coded)
but is fully exercised only once US-068 onward actually consumes these
tokens for real screen layouts — this ticket's own base styles are the only
current consumer. "Light and dark modes both work" and "theme choice is
respected... across all screens" are covered by the e2e suite; "across all
screens" specifically works for free because the mechanism is document-wide
(one `<meta>` attribute drives every `light-dark()` token everywhere), not
per-screen state.

**Real gap found and fixed during implementation (recorded here and in repo
memory)**: an author-level `color-scheme: light dark;` declared on `:root` in
the token stylesheet permanently outranks the `<meta name="color-scheme">`
element in the CSS cascade (the meta tag is equivalent to a user-agent-origin
style, the lowest-priority origin) — so `core/theme`'s runtime update to the
meta tag's `content` attribute had no visible effect at all; the page stayed
light regardless of the pinned override. Caught by the e2e test's real
`getComputedStyle` background-color assertion, not just the `<meta>` content
assertion (which passed even while nothing visually changed) — a lesson to
always pair a DOM-attribute assertion with a real rendered-style assertion
when testing anything that is supposed to visibly change the page. Fixed by
removing the redundant `color-scheme` declaration from the stylesheet
entirely and relying solely on the meta tag (documented in the CSS file
itself as a "do not re-add this" comment).

**Open questions**: none blocking. The tokens' concrete values (palette,
scale, durations) are a deliberate starting point per the ticket's own
framing ("a foundation, not a final look") — later styling tickets may
refine them without needing another design-foundations pass, since the token
names and theming mechanism are what this ticket actually locks in.

