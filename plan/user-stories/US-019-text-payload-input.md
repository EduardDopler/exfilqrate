# US-019: Enter a text payload

**Status:** in-review

**Labels:** `user-story`, `epic: sender`, `priority: must`, `area: ui`
**Epic:** EPIC-05
**Depends on:** US-006
**Blocks:** US-021

## Story

As a **sender**, I want to type or paste text to send, so that I can move a
configuration snippet or note to another device.

## Context

Text mode transfers the entered Unicode text encoded as UTF-8 bytes and performs
no app-level normalization — in particular, no line-ending conversion.

## Acceptance Criteria

```gherkin
Feature: Text payload input

  Scenario: Enter text
    Given Sender mode with Text selected
    When I enter Unicode text
    Then the payload is the exact UTF-8 bytes of that text

  Scenario: No normalization
    Given text containing CRLF and LF line endings
    When it becomes the payload
    Then line endings are preserved exactly, with no conversion

  Scenario: Empty payload rejected
    Given no text has been entered
    When I try to start a transfer
    Then it is rejected with ERR_EMPTY_PAYLOAD
```

## References

- PRD: _Sender Payload Input_.
- Use Case: UC-01 (BR-001, BR-002, BR-004).

## Analysis (2026-07-07 18:34)

**Approach:** Split the concern into pure domain logic and a thin presentation
layer, per AGENTS.md. The logic lives in a new `src/app/sender/payload.ts`:
`createTextPayload(text)` returns a `TextPayload` holding the exact UTF-8 bytes
(`TextEncoder`, which performs no normalization and no line-ending conversion),
the `byteSize`, and a Unicode `characterCount` (code-point count via
`[...text].length`, matching the entity model's "count of Unicode characters"
note). An empty string is the only rejected input — it throws an
`EmptyPayloadError` carrying `code = "ERR_EMPTY_PAYLOAD"`. Whitespace-only text
is still text and is accepted, because the payload must be preserved exactly.

**Affected files/modules:**

- `src/app/sender/payload.ts` (new) — `TextPayload`, `Payload` types, the
  `ERR_EMPTY_PAYLOAD` code, `EmptyPayloadError`, and `createTextPayload`.
- `src/app/sender/payload.test.ts` (new) — Vitest logic tests.
- Presentation and the empty-payload-on-start check are exercised through the
  shared sender screen and Playwright once the settings tickets land in this
  epic; the pure byte/normalization/empty rules are unit-tested here.

**TDD school — Chicago (classicist).** The payload factory is a pure
transformation with no collaborators to mock; asserting on the returned value
(bytes, sizes, thrown error code) is the natural, most robust test. London-style
mocking would add nothing.

**Edge cases from the Gherkin:**

- Exact UTF-8 bytes — assert against `TextEncoder` output for multi-byte
  characters (e.g. emoji, accented letters) so no normalization slips in.
- CRLF/LF preserved — feed mixed line endings and assert the bytes are
  untouched.
- Empty payload — `""` throws with `ERR_EMPTY_PAYLOAD`.

**Open questions:** None. File input (US-020) shares this module and the same
error code; the start-time rejection surfaces in the UI once US-024's broadcast
lands, so for now the error is raised by the payload factory itself, which is
what the "try to start" step ultimately calls.
