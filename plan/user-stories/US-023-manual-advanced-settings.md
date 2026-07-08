# US-023: Adjust manual and advanced settings

**Status:** done

**Labels:** `user-story`, `epic: sender`, `priority: should`, `area: ui`
**Epic:** EPIC-05
**Depends on:** US-022
**Blocks:** —

## Story

As an **advanced sender**, I want manual and advanced settings, so that I can tune
the stream for unusual conditions.

## Context

Manual basic settings expose barcode format and frame rate. Advanced settings
(behind a further toggle) expose ECC level, symbol/density level, header repeat
interval, coding overhead/redundancy target, and source-symbol/chunk size. Any
deviation from a preset becomes Custom.

> **Amended by US-057 (2026-07-08):** chunk size is no longer an independently
> settable advanced field. It is now derived from density level + ECC level
> (`deriveChunkSize`) and shown read-only in Advanced settings — setting it
> independently was the root cause of repeated capacity-mismatch bugs and had
> no reliability benefit even when set correctly (see US-057 for the full
> analysis). The "Advanced settings behind a toggle" scenario below is
> superseded: chunk size is *shown*, not *set*.

## Acceptance Criteria

```gherkin
Feature: Manual and advanced settings

  Scenario: Manual basic settings
    Given I choose Manual
    When the manual panel opens
    Then I can set barcode format and frame rate

  Scenario: Advanced settings behind a toggle
    Given the manual panel is open
    When I enable Advanced
    Then I can set ECC level, density, header interval, and redundancy
      target, and I can see the derived chunk size (superseded by US-057 —
      chunk size is shown read-only, not set)

  Scenario: Deviation becomes Custom
    Given a preset is selected
    When I change any setting away from it
    Then the selection becomes Custom rather than staying on the preset
```

## References

- PRD: _Sender Settings_.
- arc42: `04_solution_strategy.adoc` (Presets and Manual Control Hierarchy).

## Analysis (2026-07-07 18:50)

**Approach:** Populate the manual panel `renderSettingsPanel` (US-022) already
creates and returns, rather than adding a second mount point. It gets two
fieldsets: a "Manual basic" one (always visible once Manual is open) with
barcode format and frame rate, and an "Advanced" one behind its own toggle
button (`aria-expanded`, hidden by default) with ECC level, density level,
header repeat interval, redundancy target, and chunk size. Every control is a
plain, uncontrolled form input that calls `settings.setField(name, value)` on
`change`/`input`; `createSenderSettings` (US-022) already recomputes `preset`
as `Custom` on any deviation, so no new coordinator logic is needed — this
ticket is presentation only, wiring existing logic to more inputs.

Barcode format is a `<select>` with two `<option>`s, `QR` and `JAB`; the `JAB`
option is `disabled` in this ticket simply because only `QR` has a working
encoder (US-002) — the *visible, explained* disabled state with a hover/focus
message is the specific concern of US-027, which extends this same `<select>`.

**Affected files/modules:**

- `src/app/sender/ui/settings-panel.ts` — add `renderManualSettings` (basic
  fieldset) and `renderAdvancedSettings` (advanced fieldset behind a toggle),
  called from `renderSettingsPanel` against the returned manual panel element.
- `e2e/sender-manual-settings.spec.ts` (new) — Playwright test for "manual
  basic settings visible", "advanced behind its own toggle", and "changing a
  setting flips the preset to Custom" (all DOM/state visible through the
  existing preset button `aria-pressed` attributes).
- No changes needed to `src/app/sender/settings.ts` — `setField` and
  `derivePresetName` (US-022) already cover "any deviation becomes Custom".

**TDD school — Chicago, DOM via Playwright.** The only new logic is "which
inputs are visible when," which is DOM state, not unit-testable business
logic — consistent with AGENTS.md's Vitest-logic/Playwright-DOM split; no new
Vitest tests are needed since `settings.ts` is unchanged.

**Edge cases from the Gherkin:**

- Manual panel exposes barcode format and frame rate as soon as Manual opens.
- Advanced settings (ECC, density, header interval, redundancy, chunk size)
  stay hidden until the Advanced toggle is used.
- Changing any setting away from a preset moves the active selection to
  Custom (already covered at the unit level by US-022; re-verified end-to-end
  here through one representative field).

**Open questions:** None.
