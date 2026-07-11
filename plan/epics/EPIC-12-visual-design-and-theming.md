# EPIC-12: Visual Design & Theming

**Status:** done

**Labels:** `epic`, `epic: design`, `priority: should`

## Summary

Turn the functional-but-unstyled app into a cohesive, genuinely pleasant web
app. Aesthetics matter here: the UX should be smooth and easy, favour visuals
over technical text, offer extra detail on request (tooltips, ephemeral
notifications), support mandatory light and dark modes, and make success feel
clear and fun. Sender, Receiver, and Calibration are distinct screens with
distinct priorities.

This epic is deliberately **stubbed**: it fixes the UX intent and the
foundations but does not lock in final visual decisions. A dedicated brief
captures the app's logical and HTML structure so a later design pass (human or
LLM) can infer strong, consistent styling.

## Goal

Ship a coherent visual language and theming that makes the app feel finished,
accessible, and easy for non-technical users, without hard-coding a look before
the design pass.

## Scope

- A design brief mapping the app's logical architecture and rendered DOM, plus
  the UX intent below, as ready-to-use context for a styling pass.
- Design foundations: tokens for colour, typography, spacing, and radius, with
  mandatory light and dark themes.
- Styling for the app shell and mode selection.
- Styling for the Sender screen: input-first, settings, then a large, easy-to-
  scan QR element with supporting information kept visible while frames flash.
- Styling for the Receiver screen: a small camera preview, a progress-first
  layout, and a result-first layout once the transfer succeeds.
- Styling for Calibration: a distinct, intuitive treatment (minimal first,
  polish later).
- Motion, a clear and fun success moment, and accessibility: reduced-motion
  handling for the flashing stream, contrast, and focus states.

## UX intent (design inputs, not final decisions)

- Prefer visuals over technical text; surface extra detail only on request via
  tooltips and ephemeral (toast) notifications.
- Light and dark mode are mandatory.
- Success must be clearly stated and feel fun.
- Calibration needs extra polish and its own distinct styling; a minimal
  version is acceptable first.
- Sender: focus first on input selection (text/file), then optional settings,
  then Start; the flashing QR codes become the main optical element — large and
  easy to scan — while supporting information stays visible.
- Receiver: a small camera preview; the dominant element is transfer progress
  plus optional detail; on success the dominant element becomes the received
  file or text and its interaction controls.

## Out of Scope

- The behavioural features EPIC-11 adds (this epic styles them once they exist).
- Final brand, illustration, or copy decisions, deferred to the design pass the
  brief feeds.

## Dependencies

- Depends on: EPIC-11 (so the brief and styling cover the final DOM, including
  the new feedback elements).

## Child User Stories

- US-066 Author the design brief and app structure map
- US-067 Design foundations, tokens, and light/dark theming
- US-068 Style the app shell and mode selection
- US-069 Style the Sender screen
- US-070 Style the Receiver screen
- US-071 Style Calibration
- US-072 Motion, success celebration, and accessibility

## References

- PRD: _Visual Design and Theming_, _Accessibility_, _Flashing Safety_.
- System Use Cases: SI-3 (delivery/interaction), SI-4 (camera lifecycle).
- Use Cases: UC-01, UC-05, UC-06, UC-08.
- Skill: `modern-web-guidance` (consult before HTML/CSS work).

## Progress note (2026-07-11)

All seven children (US-066 through US-072) implemented, one commit each, on
`epic/12-visual-design-and-theming` (branched off `main`, which already had
every other epic merged). No cross-epic or same-epic blocks encountered — the
only dependency chain (US-066 → US-067 → the four screen-styling tickets plus
US-072) resolved in straight backlog order. 410 unit tests (406 + 4 new theme
tests), `tsc --noEmit`, prettier, and 84 e2e tests (81 + 3 new
motion/accessibility tests) all green. Two cross-cutting bugs were found and
fixed during implementation (both recorded in the relevant tickets' own
Analysis sections and in repo memory): a `[hidden]`-attribute cascade
override (US-069) and a dark-mode accent-contrast failure below WCAG AA
(US-072). A further round of post-implementation fixes addressed a
production-build-only regression (Lightning CSS's `light-dark()` downlevel
left its own polyfill variables undefined, silently dropping every themed
color in `pnpm build`/`pnpm preview` only — fixed via `cssMinify: false` in
`vite.config.ts`) and six further user-reported polish issues (QR sharpness
and size, a sticky footer for the theme toggle/diagnostics, unstyled
Manual/Advanced settings, file-input padding, and SHA-256 overflow) — all
documented in the relevant tickets and repo memory.

**APPROVED + MARKED `done` 2026-07-11** ("Approved"): all seven children
(US-066–US-072) and the epic itself set `done`. Ready to merge into `main`.
