# US-057: Derive chunk size from density and ECC

**Status:** in-review

**Labels:** `user-story`, `epic: sender`, `priority: should`, `area: ui`
**Epic:** EPIC-05
**Depends on:** US-023, US-024
**Blocks:** —

## Story

As a **sender using manual settings**, I want the chunk size to follow from the
density level and ECC level I choose, rather than being a separate dial I set
independently, so that I cannot create a wasteful or mismatched combination and
every frame always fills the barcode it is rendered into.

## Context

Chunk size is the fountain codec's source-symbol size — how many payload bytes
each source symbol (and therefore each data frame's `d` field) carries. Today
Manual/Advanced settings expose it as an **independent** input alongside density
level (QR version) and ECC level. That independence is the root cause of three
separate capacity-mismatch bugs already seen in EPIC-05 (US-024 preset sizing,
the manual density-below-chunk bug, and the header-too-small bug), and it also
allows a purely wasteful configuration.

**Why chunk size should not be independently settable (the analysis behind this
ticket):**

- For a **fixed** QR version, chunk size has no independent effect on
  reliability. Per-frame scannability is a function of module size (QR version)
  and ECC level; loss tolerance is a function of the fountain redundancy target
  (`redundancyTarget`); speed is `frameRate`. None of these is chunk size.
- The only thing an independent chunk size can do is deviate from "fill the
  code." Deviating **up** is already clamped away (`effectiveSymbolSize` in
  `broadcast.ts`). Deviating **down** — under-filling — produces a physically
  large, dense, hard-to-scan code whose spare capacity becomes inert QR padding
  codewords (`0xEC`/`0x11`), not extra payload and not extra error correction.
  Under-filling is strictly worse: a bigger target to damage for the same fixed
  Reed–Solomon budget, more frames needed, no benefit.
- Therefore the optimal chunk size is fully determined once density and ECC are
  chosen: **fill the optical capacity.** That is already exactly how the presets
  are defined (`PRESET_PARAMETERS.chunkSize` equals each preset's optical
  capacity minus the 16-byte degree-1 frame envelope).

This ticket adopts **Design A**: keep density level (QR version) as the primary
size knob and make chunk size a **derived, read-only** value shown in the UI —
computed from the current density and ECC — rather than an independently
editable field. Design B (invert: pick chunk size, auto-size the QR version) was
considered and rejected as a larger change that also reverses the current
`renderQrFrame(version = densityLevel)` pinning.

This supersedes the "I can set … chunk size" behavior of US-023; that story's
acceptance criteria are amended here (see below).

## Acceptance Criteria

```gherkin
Feature: Chunk size derived from density and ECC

  Scenario: Chunk size is shown but not editable
    Given the manual panel is open with Advanced enabled
    When I view the advanced settings
    Then chunk size is displayed as a read-only value
    And there is no editable chunk size input

  Scenario: Chunk size follows the density level
    Given Advanced settings are open
    When I change the density level
    Then the displayed chunk size updates to the largest source-symbol size a
      data frame can carry at that density and ECC

  Scenario: Chunk size follows the ECC level
    Given Advanced settings are open
    When I change the ECC level
    Then the displayed chunk size updates accordingly

  Scenario: A preset's chunk size matches its transmitted symbol size
    Given a preset is selected
    When the transfer streams
    Then the displayed chunk size equals the header frame's symSz exactly

  Scenario: Changing density alone no longer produces a mismatch
    Given a preset is selected
    When I lower the density level in Advanced settings
    Then the chunk size lowers with it and every data frame still fits and
      streams
```

## Analysis / Implementation Notes

**Single source of truth for the derivation.** Introduce one function that
computes the derived chunk size from density + ECC, and have both the settings
coordinator (for display and preset matching) and the broadcast loop (for actual
symbol sizing) use it, so the displayed value and the transmitted `symSz` can
never drift apart.

- `deriveChunkSize(densityLevel, eccLevel): number` =
  `max(1, maxOpticalPayloadCapacity(densityLevel, eccLevel) - dataFrameOverhead())`,
  where `dataFrameOverhead()` is the serialized byte length of a minimal
  degree-1 data frame (`serializeDataFrame(buildDataFrame({ v, id:1, seq:0,
  ix:[0], d: empty }))`). This is exactly the body of `broadcast.ts`'s current
  `effectiveSymbolSize` minus the `Math.min(settings.chunkSize, …)` clamp.
- Recommended home: `src/app/sender/settings.ts` (it is a sender-settings
  concern and that file already imports `maxOpticalPayloadCapacity` and
  `minimumHeaderFrameSize`). Export it so `broadcast.ts` can import it. The
  overhead measurement should be memoized like the other capacity helpers.

**`src/app/sender/settings.ts`:**

- Remove `chunkSize` from `SenderSettingsParameters` (it is no longer an
  independently settable parameter).
- Remove the `chunkSize` entry from all four `PRESET_PARAMETERS` tuples.
- Add a derived `readonly chunkSize: number` to the `SenderSettings` view
  (the full state returned by `getState()`), computed via `deriveChunkSize`
  from the current `densityLevel`/`eccLevel` whenever state is (re)built in
  `selectPreset` and `setField`.
- Remove the `chunkSize` comparison from `derivePresetName` — with chunk size
  derived from density + ECC, matching those two already implies a matching
  chunk size, so comparing it is redundant.
- `setField` must reject `"chunkSize"` as a settable field. Since it is being
  removed from `SenderSettingsParameters`, the type system already prevents
  `setField("chunkSize", …)` at compile time; no runtime guard is needed, but
  confirm no caller still passes it.
- **Verify the derived preset values match the shipped numbers** (Reliable 149,
  Balanced 518, Fast 1283, Maximum 2198). They should, by construction
  (optical capacity − 16). If any differs, the derived value is authoritative —
  update ADR 9 / US-003 to match rather than forcing the old constant.

**`src/app/sender/broadcast.ts`:**

- Replace `effectiveSymbolSize`'s clamp with a direct call to the shared
  `deriveChunkSize(settings.densityLevel, settings.eccLevel)`. Because chunk
  size is no longer an independent field, the `Math.min(settings.chunkSize, …)`
  clamp is gone; the value is derived directly. The header's `symSz` continues
  to reflect this derived value (it already reads from `symbolSize`).
- `BroadcastFields.settings` is `SenderSettingsParameters`, which no longer
  carries `chunkSize`; update accordingly.

**`src/app/sender/ui/settings-panel.ts`:**

- Replace the chunk-size `<input type="number">` and its `change` handler with a
  read-only display. Keep the `Chunk size (bytes)` label so the existing
  `getByLabel("Chunk size (bytes)")` visibility assertion still resolves — use a
  labelable read-only element (an `<output>` inside the `<label>`, or a
  disabled/`readonly` input) updated in the existing `render()` subscription
  from `settings.getState().chunkSize`.
- Remove the `setField("chunkSize", …)` call.

**Tests:**

- `src/app/sender/broadcast.test.ts`: the fixture at line 17 sets
  `chunkSize: 8`; remove it and update the assertions that read
  `settings.chunkSize` (lines ~40, 42, 83) to compute the expected symbol size
  via the shared `deriveChunkSize(density, ecc)` instead. The
  `describe("mismatched manual density/chunk size settings")` block (line ~161)
  no longer describes a reachable state — with derived chunk size, lowering
  density automatically lowers chunk size, so there is no mismatch to test. Re-
  purpose it into a positive test ("lowering density lowers the derived symbol
  size and frames still fit") or remove it.
- `src/app/sender/settings.test.ts`: does not currently reference chunk size, so
  no change is expected beyond confirming `derivePresetName`/`setField` tests
  still pass after the field is removed. Add a small unit test that
  `getState().chunkSize` equals `deriveChunkSize(density, ecc)` for a preset and
  updates when density/ECC change.
- `e2e/sender-manual-settings.spec.ts`: the "advanced visible" test asserts
  `getByLabel("Chunk size (bytes)")` is visible — keep that, but if any test
  ever *filled* the chunk-size input, change it to assert read-only instead.
- `e2e/sender-broadcast.spec.ts`: the test "keeps streaming changing frames
  after manually lowering the density level below the current chunk size"
  (line ~84) is now a description of an impossible state. Reframe it to "lowering
  the density level still streams a changing sequence" (the stream must still
  change; the mismatch premise is gone) or remove it. **Note for the
  implementer:** this test previously guarded a real bug — do not delete it
  silently; convert it into the positive guarantee.

**Docs to update (regenerate arc42 HTML afterward — `cd src/docs &&
./dtcw generateHtml`, and commit the generated `arc42.html`):**

- `src/docs/specs/prd.adoc` (_Sender Settings_ → Advanced settings): change
  "Source-symbol or chunk size" from a settable advanced control to a derived,
  shown value.
- `src/docs/specs/supplementary-entity-model.adoc` (`SenderSettings` table):
  the `chunkSize` row must describe it as **derived** from density/ECC and
  read-only, not an "Advanced" settable attribute; update the VR-25 cross-
  reference note.
- `src/docs/arc42/chapters/09_architecture_decisions.adoc` (ADR 9 preset
  table + notes): note that chunk size is now derived from density/ECC (the
  table values are the derived results). Consider a short "Post-implementation
  finding (EPIC-05, US-057)" bullet explaining why the dial was removed.
- `src/docs/arc42/chapters/04_solution_strategy.adoc` (Presets and Manual
  Control Hierarchy): update the "Manual Advanced … exposing raw fountain block
  chunk sizes" wording — chunk size is shown, not exposed for editing.
- `src/docs/specs/supplementary-validation-rules.adoc` (VR-25): with chunk size
  derived, data frames are encodable by construction; VR-25's data-frame clause
  is now automatic (the header-too-low hard rejection, `ERR_DENSITY_TOO_LOW`,
  still stands). Reword VR-25 accordingly rather than deleting it.
- `plan/user-stories/US-023-manual-advanced-settings.md`: amend its "Advanced
  settings behind a toggle" scenario — chunk size is *shown*, not *set* — and
  add a short note pointing to US-057 as the superseding decision.

## Amends

- **US-023** — removes chunk size from the set of independently editable
  advanced settings; it becomes a derived, read-only display.

## References

- PRD: _Sender Settings_.
- arc42: `04_solution_strategy.adoc` (Presets and Manual Control Hierarchy),
  `09_architecture_decisions.adoc` (ADR 9 preset table).
- Entity model: `supplementary-entity-model.adoc` (`SenderSettings.chunkSize`).
- Validation rules: `supplementary-validation-rules.adoc` (VR-25).
- Related: US-022 (presets), US-024 (broadcast / `effectiveSymbolSize`
  derivation), US-031 (Base64 optical capacity).

## Open questions

- None blocking. If the implementer finds a derived preset value that differs
  from the shipped constant by more than a byte or two, surface it before
  overwriting the ADR 9 / US-003 tables, in case it signals an overhead-
  measurement change rather than a rounding difference.

## Implementation notes (2026-07-08)

Implemented as designed, on `main` (no feature branch — small, self-contained
change requested directly).

- `sender/settings.ts`: added `deriveChunkSize(densityLevel, eccLevel)`
  (memoized `dataFrameOverhead()` + `maxOpticalPayloadCapacity`), removed
  `chunkSize` from `SenderSettingsParameters` and all four
  `PRESET_PARAMETERS` tuples, added it as a computed field on `SenderSettings`
  via a new `buildSettingsState(preset, parameters)` helper used by both
  `selectPreset` and `setField`. Dropped the now-redundant `chunkSize`
  comparison from `derivePresetName`.
- `sender/broadcast.ts`: `effectiveSymbolSize`'s clamp replaced by a direct
  `deriveChunkSize(settings.densityLevel, settings.eccLevel)` call.
- `sender/ui/settings-panel.ts`: chunk size input replaced with a read-only
  `<output>` inside the existing `<label>` (kept the same accessible name so
  `getByLabel("Chunk size (bytes)")` still resolves).
- Verified the **open question** above: derived values reproduce the shipped
  constants exactly (Reliable 149, Balanced 518, Fast 1283, Maximum 2198) — no
  drift, no ADR 9/US-003 number changes needed.
- Tests updated: `broadcast.test.ts` (fixture no longer sets `chunkSize`;
  expectations use `deriveChunkSize`; the old "mismatched manual
  density/chunk size" describe block — now an unreachable state — was
  reframed into a positive "chunk size follows a manually lowered density
  level" guarantee, not deleted). `settings.test.ts` (preset equality checks
  include the derived `chunkSize`; added a `describe("derived chunk size")`
  block covering density/ECC-driven updates and preset-matching).
  `e2e/sender-broadcast.spec.ts`'s density-lowering test renamed/reworded to
  match the new reality (test body unchanged — it was already a positive
  assertion). `e2e/sender-manual-settings.spec.ts` needed no change (the
  `<output>` stays labelable and visible the same way the old `<input>` was).
- Docs updated: PRD (_Sender Settings_), `supplementary-entity-model.adoc`
  (`SenderSettings.chunkSize` marked derived), ADR 9 (new "Post-implementation
  finding (EPIC-05, US-057)" bullet + reworded preset-parameters intro),
  `04_solution_strategy.adoc` (Manual Advanced wording), VR-25 (reworded: only
  the header-size rejection remains an active check; the data-frame clamp is
  now unreachable by construction). `arc42.html` regenerated. US-023 amended
  in place with a note pointing here.
- Full suite green: 267 unit tests, `tsc --noEmit`, prettier, 44 e2e tests.

## References
