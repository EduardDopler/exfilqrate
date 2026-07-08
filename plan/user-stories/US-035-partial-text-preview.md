# US-035: Preview partial text before verification

**Status:** in-review

**Labels:** `user-story`, `epic: receiver`, `priority: should`, `area: ui`
**Epic:** EPIC-06
**Depends on:** US-018, US-031
**Blocks:** —

## Story

As a **receiver**, I want to watch text materialize as symbols arrive, so that I
get early feedback that the right content is coming in.

## Context

Text mode may show provisional partial text before final hash verification, with
placeholders for missing byte ranges. Copy actions stay disabled until
verification succeeds.

## Acceptance Criteria

```gherkin
Feature: Partial text preview

  Scenario: Provisional text fills in
    Given a text transfer in progress
    When source symbols arrive
    Then the text box fills in with placeholders for missing byte ranges

  Scenario: Copy disabled until verified
    Given provisional partial text is shown
    When verification has not yet succeeded
    Then Copy remains disabled
```

## References

- PRD: _Progress Visualization_ (text).
- VISION.md: Progress Visualization.

## Analysis (2026-07-08 10:30)

**Approach:** `FountainDecoder` (US-017, `core/codec/erasure`) gained a
`partialData()` accessor exposing the raw bytes solved so far for each
source index (`undefined` where still missing) — the same underlying state
`progress()`'s `origins` already classifies, just returning the actual
bytes instead of a grey/blue/green label. A new, pure
`receiver/partial-text.ts` (`buildPartialTextPreview`) decodes each solved
slice as best-effort UTF-8 and substitutes a repeated placeholder character
(`"░"`) for each still-missing slice, sized to that slice's exact expected
byte length (computed from the header's `sz`/`symSz`, so even a missing
*final*, shorter slice gets a correctly-sized placeholder run).
`collection.ts` (US-032) exposes this as `getPartialText()`: `undefined`
before detection or for non-text payloads, the live provisional preview
while `"collecting"`, and the exact final text once `"complete"`.
`ui/partial-text-panel.ts` renders it, hidden for file payloads (US-036's
progress grid covers those) or before any transfer is detected.

**"Copy disabled until verified" is satisfied by omission, not a new
disabled control.** No Copy action exists anywhere in the codebase yet —
it is US-038's job (Deliver text), itself blocked on US-042 (Receiver
verification, EPIC-07, not yet done). Since there is no Copy button to
wire up prematurely, the AC's intent ("never let Copy work before
verification") cannot be violated by this ticket; US-038 will gate its own
new Copy action on `TransferCollection`'s `"complete"` state plus a
separate hash-verification result, at which point that ticket's own tests
will cover the gating directly.

**TDD school:** Chicago (classical) throughout —
`buildPartialTextPreview` is pure and tested with real byte slices;
`collection.test.ts`'s new `getPartialText` cases feed real sealed,
serialized frames and assert on the real resulting preview string,
including the "exact final text once complete" case.

**Edge cases from the Gherkin and beyond:**
- Before any data frame is fed (header detected, `sym`/`symSz` known but no
  symbol solved yet), the preview is an empty string (nothing to show at
  all, since the decoder hasn't established a slice count internally
  until its first `addBlock`) rather than a misleadingly full placeholder
  run.
- A missing final slice (shorter than a full `symSz`) gets a placeholder
  run sized to its true, shorter byte length, not a full `symSz`-length
  one.
- Once `"complete"`, the preview switches to the exact reconstructed text
  (no placeholders) — still explicitly documented as *not itself* a
  verification signal; the caller must separately check the SHA-256 hash
  (US-041/US-042) before treating it as trustworthy.
- A multi-byte UTF-8 character split across a slice boundary may render
  imperfectly at that seam mid-transfer — an accepted, documented
  limitation of a provisional preview, not the final verified text.

**Open questions:** None blocking. US-038 (Deliver text) will read
`getPartialText()`'s `"complete"` branch (or reconstruct the same way) once
it adds the actual Copy/Save/Download actions gated on hash verification.
