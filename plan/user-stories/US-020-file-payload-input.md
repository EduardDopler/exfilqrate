# US-020: Select a file payload

**Status:** in-review

**Labels:** `user-story`, `epic: sender`, `priority: must`, `area: ui`
**Epic:** EPIC-05
**Depends on:** US-006
**Blocks:** US-021

## Story

As a **sender**, I want to select a single file to send, so that I can move it to
another device across an air gap.

## Context

File mode preserves the selected file bytes exactly and carries file name and MIME
type metadata when available. A transfer contains exactly one payload.

## Acceptance Criteria

```gherkin
Feature: File payload input

  Scenario: Select a file
    Given Sender mode with File selected
    When I choose a file
    Then the payload is the exact bytes of that file
    And its file name and MIME type are captured when available

  Scenario: One payload per transfer
    Given a file is selected
    When I look at the payload
    Then it is exactly one file (no multi-file or folder selection)

  Scenario: Empty selection rejected
    Given no file has been selected
    When I try to start a transfer
    Then it is rejected with ERR_EMPTY_PAYLOAD
```

## References

- PRD: _Sender Payload Input_.
- Use Case: UC-02 (BR-001, BR-002, BR-004).

## Analysis (2026-07-07 18:40)

**Approach:** Extend `src/app/sender/payload.ts` (already holding `TextPayload`
and the shared `ERR_EMPTY_PAYLOAD`/`EmptyPayloadError` from US-019) with
`createFilePayload(file: File): Promise<FilePayload>`. It reads the file's
bytes exactly via `file.arrayBuffer()` (no re-encoding, no transformation) and
captures `fileName` (`file.name`) and `mimeType` (`file.type`, which the
browser leaves as `""` when unknown — normalized to `null` to match the
entity model's `string | null`). Because the DOM's `<input type="file">`
without a `multiple` attribute and without `webkitdirectory` already limits
the browser picker to exactly one file (no folder), "one payload per transfer"
is enforced structurally by the input element's configuration, not by extra
application code — `FileList` is only ever read at index 0.

**Affected files/modules:**

- `src/app/sender/payload.ts` — add `createFilePayload`.
- `src/app/sender/payload.test.ts` — Vitest logic tests using the platform
  `File` global (Node 20+ has it; confirmed available in this project's Node
  runtime).
- `src/app/sender/ui/payload-input.ts` — add a Text/File mode toggle and a
  single-file `<input type="file">` (no `multiple`, no `webkitdirectory`);
  `readPayload()` dispatches to `createTextPayload`/`createFilePayload` based
  on the active mode and throws `EmptyPayloadError` when the active mode has
  nothing entered/selected.
- `e2e/sender-file-payload.spec.ts` (new) — Playwright test using
  `page.setInputFiles` to verify byte-exact capture and the empty-selection
  rejection.

**TDD school — Chicago (classicist)**, consistent with US-019: `createFilePayload`
is a pure async transformation over a real `File`/`Blob` (available in both
Vitest's Node runtime and Playwright's browser), so asserting on its return
value directly is simplest and most robust.

**Edge cases from the Gherkin:**

- Exact bytes — construct a `File` from arbitrary binary bytes (including
  non-UTF8-decodable bytes) and assert round-trip equality.
- Metadata captured when available — assert `fileName`/`mimeType` are
  populated from the `File`; also cover the case where `file.type` is empty
  (unknown MIME), asserting `null` rather than `""`.
- One file only — verified structurally (input element config), plus a unit
  test that `createFilePayload` only ever accepts a single `File`, not a list.
- Empty selection rejected — no file chosen yet and starting a transfer while
  File mode is active throws `ERR_EMPTY_PAYLOAD`, same code and error class as
  US-019 (empty text), reusing `EmptyPayloadError`.

**Open questions:** None. Reusing `EmptyPayloadError`/`ERR_EMPTY_PAYLOAD` from
US-019 avoids duplicating the shared result code per SI-1/Result Model.
