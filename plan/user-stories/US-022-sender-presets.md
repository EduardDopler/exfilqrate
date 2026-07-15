# US-022: Choose a sender preset

**Status:** done

**Labels:** `user-story`, `epic: sender`, `priority: must`, `area: ui`
**Epic:** EPIC-05
**Depends on:** US-003
**Blocks:** US-024

## Story

As a **sender**, I want to pick from clear presets, so that I can choose a good
configuration without understanding QR internals.

## Context

The settings UI shows presets first: Reliable, Balanced, Fast, Aggressive. Manual
settings are hidden until requested.

## Acceptance Criteria

```gherkin
Feature: Sender presets

  Scenario: Presets shown first
    Given the sender settings UI
    When it opens
    Then Reliable, Balanced, Fast, and Aggressive presets are shown first
    And manual settings are hidden until I choose Manual

  Scenario: Aggressive is marked demanding
    Given the preset list
    When I view Aggressive
    Then it is clearly marked as demanding

  Scenario: Preset applies concrete parameters
    Given I select a preset
    When it applies
    Then it sets the QR density, ECC, frame rate, header interval, and chunk size
      from the defined mapping
```

## References

- PRD: _Sender Settings_.
- Depends on preset mappings from US-003.

## Analysis (2026-07-07 18:44)

**Approach:** Add `src/app/sender/settings.ts`, a `createSenderSettings()`
coordinator (same factory-with-`getState`/`subscribe` shape as
`core/state`'s `createAppState()`, per the codebase's existing convention).
It holds a `SenderSettings` snapshot (per `supplementary-entity-model.adoc`:
`preset`, `barcodeFormat`, `frameRate`, `eccLevel`, `densityLevel`,
`headerRepeatInterval`, `redundancyTarget`, `chunkSize`), defaulting to
`Balanced` per the entity model's "Default Balanced" note.
`PRESET_PARAMETERS` is a literal table transcribing US-003's provisional
mapping (Reliable/Balanced/Fast/Aggressive → QR version/density, ECC level, frame
rate, header interval, chunk size, redundancy target). `selectPreset(name)`
applies a preset's full parameter tuple atomically. `setField(key, value)`
(added now so US-023 can build directly on it) applies one manual change and
recomputes `preset` as `Custom` whenever the resulting settings no longer
match any preset's tuple exactly — implemented as `derivePresetName(settings)`,
a small pure helper so "does this match a known preset" has one
implementation shared by both entry points.

**Affected files/modules:**

- `src/app/sender/settings.ts` (new) — `SenderSettings`, `PresetName`,
  `PRESET_PARAMETERS`, `createSenderSettings()`.
- `src/app/sender/settings.test.ts` (new) — Vitest logic tests.
- `src/app/sender/ui/settings-panel.ts` (new) — renders the four preset
  buttons first, a "Manual" toggle that reveals/hides the manual panel
  (populated by US-023), and marks Aggressive as demanding.
- `src/app/sender/ui/screen.ts` — mounts the settings panel above the start
  control.
- `e2e/sender-presets.spec.ts` (new) — Playwright test for "presets shown
  first, manual hidden until chosen" and "Aggressive marked demanding" (DOM
  presentation); the parameter-mapping scenario is unit-tested since it is
  pure data, not DOM behavior.

**TDD school — Chicago (classicist)**, consistent with US-019/US-020: the
settings coordinator is state + pure derivation with no external
collaborators to mock.

**Edge cases from the Gherkin:**

- Presets shown first, manual hidden until requested — DOM/e2e assertion.
- Aggressive clearly marked demanding — DOM/e2e assertion (a visible "demanding"
  label/badge on the Aggressive button).
- Preset applies the full concrete tuple — unit test asserts every field
  from `PRESET_PARAMETERS` lands in the coordinator's state after
  `selectPreset`.

**Open questions:** None. The exact preset values are the provisional US-003
table; if calibration (EPIC-08) later corrects them, only
`PRESET_PARAMETERS` needs updating, not the coordinator logic.
