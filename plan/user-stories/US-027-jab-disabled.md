# US-027: Show JAB as a disabled future format

**Status:** in-review

**Labels:** `user-story`, `epic: sender`, `priority: should`, `area: ui`
**Epic:** EPIC-05
**Depends on:** US-022
**Blocks:** —

## Story

As a **sender**, I want to see that JAB code is a planned future format that is
currently disabled, so that I understand why I cannot select it.

## Context

JAB must be visible as a future capability but disabled in v1, with an explanation
of why it is unavailable.

## Acceptance Criteria

```gherkin
Feature: JAB disabled

  Scenario: JAB visible but disabled
    Given the barcode format options
    When I view them
    Then QR is selectable and JAB is visible but disabled

  Scenario: Explanation given
    Given JAB is disabled
    When I focus or hover it
    Then a message explains it will arrive in a later version

  Scenario: Selecting an unsupported format is rejected
    Given a disabled/future format
    When it is somehow requested
    Then the app returns ERR_UNSUPPORTED_FORMAT
```

## References

- PRD: _Barcode Formats_.
- System Use Cases: `ERR_UNSUPPORTED_FORMAT`.

## Analysis (2026-07-07 18:52)

**Approach:** Replace US-023's barcode-format `<select>` (which used a native
`disabled` `<option>` — unfocusable, so it could never satisfy "focus or
hover it explains why") with a two-button format group, matching the
preset/toggle button pattern already used elsewhere in this panel. QR is a
normal, clickable choice. JAB is rendered `aria-disabled="true"` (kept
focusable and hoverable, unlike the native `disabled` attribute) with a
`title` tooltip for mouse hover and an adjacent, always-rendered description
(`aria-describedby`) explaining it arrives in a later version, satisfying
"focus or hover" for both pointer and keyboard/screen-reader users. Clicking
JAB calls `settings.setField("barcodeFormat", "JAB")`; that call now throws a
new `UnsupportedFormatError` (code `ERR_UNSUPPORTED_FORMAT`, same shape as
US-019/US-020's `EmptyPayloadError`) from `settings.ts`, caught by the panel
to show the result code without applying the change.

**Affected files/modules:**

- `src/app/sender/settings.ts` — add `ERR_UNSUPPORTED_FORMAT`,
  `UnsupportedFormatError`, and reject `setField("barcodeFormat", "JAB")`
  before it reaches `derivePresetName`.
- `src/app/sender/settings.test.ts` — unit tests for the rejection and for QR
  remaining accepted.
- `src/app/sender/ui/settings-panel.ts` — swap the barcode format `<select>`
  for a QR/JAB button pair with the disabled-but-focusable JAB button,
  explanation text, and an error status line.
- `e2e/sender-manual-settings.spec.ts` — update the barcode-format assertions
  for the new button markup (the `<select>`-based `getByLabel("Barcode
  format")` assertion moves to per-button checks).
- `e2e/sender-jab-disabled.spec.ts` (new) — Playwright test for "JAB visible
  but disabled with explanation" and "selecting it is rejected".

**TDD school — Chicago**, consistent with the rest of `settings.ts`: the
rejection is a pure state-transition check, asserted directly on the thrown
error and unchanged state.

**Edge cases from the Gherkin:**

- JAB visible, QR selectable — DOM assertion.
- Explanation on focus/hover — asserted via the `title` attribute and the
  always-present `aria-describedby` text (real mouse hover isn't reliably
  assertable in Playwright without OS-level events, so the accessible
  description is the testable proxy for "explains on focus or hover").
- Selecting an unsupported format rejected with `ERR_UNSUPPORTED_FORMAT` —
  unit-tested on `settings.ts` directly, and end-to-end via a forced click on
  the disabled-but-clickable JAB button.

**Open questions:** None.
