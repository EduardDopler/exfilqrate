# US-039: Deliver a verified image

**Status:** in-review

**Labels:** `user-story`, `epic: receiver`, `priority: should`, `area: ui`
**Epic:** EPIC-06
**Depends on:** US-042, US-040
**Blocks:** —

## Story

As a **receiver**, I want a verified image previewed with copy and save options, so
that I can view and keep it deliberately.

## Context

After verification, show a verified image preview, offer Copy when browser support
exists, and offer Save/Download. Image previews appear only after verification.

## Acceptance Criteria

```gherkin
Feature: Image delivery

  Scenario: Verified image preview
    Given an image file passed hash verification
    When delivery is shown
    Then a verified image preview is displayed
    And Save/Download is offered, plus Copy where the browser supports it

  Scenario: No preview before verification
    Given an image transfer not yet verified
    When it is in progress
    Then no image preview is shown (grid only)
```

## References

- PRD: _Integrity and Delivery_ (image), _Progress Visualization_.
- Use Case: UC-05.

## Analysis (2026-07-08 09:55)

**Approach:** Reuse US-040's file-delivery branch and add an image-specific
layer on top of it. First, move `isImageMimeType` (built for US-028's sender
thumbnail) out of `sender/payload.ts` into the mode-agnostic
`core/io/index.ts`, since it is now needed on the receiver side too — a
small, justified refactor (pure predicate over a MIME-type string, no
sender-specific data), not a scope-creeping rewrite. Add
`supportsImageCopy()` to `delivery.ts`: checks for `ClipboardItem` and
`navigator.clipboard.write` support (referencing the globals directly and
stubbable via `vi.stubGlobal`, the same pattern already used by
`core/pwa`/`core/media`/US-043's clipboard copy). `delivery-panel.ts`'s file
branch gains: when `isImageMimeType(header.m ?? null)` is true, render an
`<img>` preview (built from a short-lived `URL.createObjectURL`, revoked on
`load` — the same pattern `review-panel.ts`'s thumbnail already established
for US-028) and, only when `supportsImageCopy()` is true, a Copy button that
writes a `ClipboardItem` built from the image `Blob` (`SI-3`-style clipboard
integration, extended to images). Per BR-005 ("image previews appear only
after verification"), the preview only ever renders inside the already-
verified branch of `render()` — there is no separate "in-progress" image
preview path to guard against, since `delivery-panel.ts` as a whole is
hidden until `verified`.

**Affected files:** `src/app/core/io/index.ts` (+ `index.test.ts`, gains
`isImageMimeType`), `src/app/sender/payload.ts` (+ `payload.test.ts`, loses
it), `src/app/sender/ui/review-panel.ts` (import path update only, no
behavior change), `src/app/receiver/delivery.ts` (+ `delivery.test.ts`,
gains `supportsImageCopy`), `src/app/receiver/ui/delivery-panel.ts` (image
preview + conditional Copy).

**TDD school:** Chicago for `supportsImageCopy` (real global stubbing via
`vi.stubGlobal`, no mock framework indirection) — same style as
`core/media`'s `requestCameraStream` tests.

**Edge cases from the Gherkin:** "Verified image preview" (preview +
Save/Download + Copy-where-supported); "No preview before verification"
(already structurally guaranteed — the whole delivery panel, preview
included, is gated on `verified`, so there is nothing additional to test
beyond the existing US-038 scaffolding e2e test, which already covers "the
Delivery region — and everything inside it — stays hidden until verified").

**Open questions:** none.
