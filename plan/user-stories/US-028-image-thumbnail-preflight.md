# US-028: Preview an image thumbnail on preflight

**Status:** done

**Labels:** `user-story`, `epic: sender`, `priority: should`, `area: ui`
**Epic:** EPIC-05
**Depends on:** US-021
**Blocks:** —

## Story

As a **sender**, I want a thumbnail of an image file before sending, so that I can
confirm I selected the right content at a glance.

## Context

For image files, the sender shows a thumbnail preview on preflight so the user can
confirm the selected content.

## Acceptance Criteria

```gherkin
Feature: Image thumbnail on preflight

  Scenario: Image file shows a thumbnail
    Given a selected file whose MIME type is an image
    When the preflight screen shows
    Then a thumbnail preview of the image is displayed

  Scenario: Non-image files show no thumbnail
    Given a non-image file
    When the preflight screen shows
    Then no thumbnail is shown, only metadata
```

## References

- PRD: _Sender Payload Review_.
- Use Case: UC-02.

## Analysis (2026-07-08 08:20)

**Approach:** Add a pure predicate `isImageMimeType(mimeType)` to
`sender/payload.ts` (colocated with `FilePayload`, whose `mimeType` field it
inspects) — "is an image" means the MIME type string starts with `image/`,
with no name/byte sniffing and no guessing when the MIME type is unknown
(`null`), matching the AC's two scenarios exactly (image MIME → thumbnail,
anything else → no thumbnail). `review-panel.ts` (US-021) checks this once
per review and, when true, prepends an `<img>` thumbnail built from the
file's exact bytes via a short-lived `URL.createObjectURL` (revoked on the
image's `load` event, since the bytes are already decoded into the image by
then and the URL is no longer needed).

**Affected files:** `src/app/sender/payload.ts` (+ test) — new
`isImageMimeType`. `src/app/sender/ui/review-panel.ts` — renders the
thumbnail ahead of the metadata `<dl>` for file payloads whose MIME type is
an image. New `e2e/sender-image-thumbnail.spec.ts` covering both Gherkin
scenarios.

### Superseding note (2026-07-15)

`review-panel.ts` was removed (US-021's superseding note); the thumbnail
now renders in `sender/ui/summary-panel.ts` instead, and — since that panel
appears as soon as a file is selected, not only once Start is pressed — the
thumbnail is now visible earlier than before too. `isImageMimeType` itself
is untouched.

**TDD school:** Chicago for the predicate (plain input/output, no
collaborators). The thumbnail's actual rendering is DOM/`Blob`/object-URL
behavior, so it is covered only by Playwright, per AGENTS.md's Vitest
logic-only convention — `e2e/sender-image-thumbnail.spec.ts` asserts a real
1x1 PNG decodes (`naturalWidth === 1`) for an image file and that no
`alt="Preview of the selected image"` element exists for a non-image file.

**Edge cases from the Gherkin:** "Non-image files show no thumbnail" is
covered by simply not calling `renderThumbnail` at all when
`isImageMimeType` is false — there is no separate "hidden thumbnail" element
to accidentally leave visible. A file with an unknown (`null`) MIME type is
treated as non-image, consistent with `isImageMimeType`'s conservative
"unknown is not an image" reading (also unit-tested).

**Open questions:** None.
