# US-021: Review the payload before sending

**Status:** done

**Labels:** `user-story`, `epic: sender`, `priority: must`, `area: ui`
**Epic:** EPIC-05
**Depends on:** US-019, US-020, US-041, US-011
**Blocks:** US-024

## Story

As a **sender**, I want a preflight review of what I am about to send, so that I
can confirm the content and settings before flashing begins.

## Context

Before transmission the sender shows payload type, size details, hash status, a
random transfer ID, the protocol version, an image thumbnail when applicable, and
a flashing note.

## Acceptance Criteria

```gherkin
Feature: Payload review

  Scenario: Text review
    Given a text payload
    When the preflight screen shows
    Then it displays character count, byte size, SHA-256 status, transfer ID,
      and protocol version

  Scenario: File review
    Given a file payload
    When the preflight screen shows
    Then it displays file name, byte size, MIME type when available, SHA-256
      status, transfer ID, and protocol version

  Scenario: Flashing note present
    Given any payload
    When the preflight screen shows
    Then a note warns that rapid flashing may occur during transmission
```

## References

- PRD: _Sender Payload Review_.
- Use Cases: UC-01, UC-02.

## Analysis (2026-07-08 07:20)

**Approach:** Introduce a small `sender/review.ts` controller (same
factory/`getState`/`subscribe` shape as `core/state`'s `createAppState()` and
`sender/settings.ts`'s `createSenderSettings()`) that assembles the preflight
snapshot: the payload itself, a fresh transfer ID (`generateTransferId`,
US-044), the compiled `PROTOCOL_VERSION` (US-015), and a `hashStatus` union
(`{state:"computing"}` → `{state:"ready", hash}`) that resolves once
`hashPayload` (US-041) finishes. A pure presentation module
`sender/ui/review-panel.ts` renders that controller's state into a `<dl>`
inside a `role="region" aria-label="Payload review"` container and subscribes
to re-render when the hash resolves. `sender/ui/screen.ts` now shows the
review after a successful `readPayload()` instead of the old one-line
"Payload ready (N bytes)" status, replacing/clearing it back out on
`ERR_EMPTY_PAYLOAD`.

**Affected files:** new `src/app/sender/review.ts` +
`review.test.ts`; new `src/app/sender/ui/review-panel.ts`; edited
`src/app/sender/ui/screen.ts` (wires the review in on successful payload
read) and `src/app/sender/index.ts` (barrel export); edited
`e2e/sender-text-payload.spec.ts` and `e2e/sender-file-payload.spec.ts` (their
"payload accepted" assertion now reads the review region instead of the
removed inline status text); new `e2e/sender-payload-review.spec.ts` covering
this ticket's three Gherkin scenarios directly.

**TDD school:** Chicago (state-based). `review.ts`'s controller is exercised
via real collaborators — real `hashPayload` (already unit-tested against known
digests in US-041) and real `generateTransferId` (already unit-tested for
range/uniqueness in US-044) — asserting the resulting snapshot's shape and
that the hash eventually resolves, rather than mocking those collaborators.
This matches the established pattern for every other factory-style
controller in this codebase (`core/state`, `core/pwa`, `sender/settings`).

## Superseding note (2026-07-15)

The user observed that this preflight review and US-060's live payload
summary showed almost identical facts (size, characters/file name, MIME
type, SHA-256) a second time, immediately after the first. `sender/review.ts`
and `sender/ui/review-panel.ts` were removed; their remaining unique content
(transfer ID, protocol version, image thumbnail, flashing note) was folded
into `sender/summary.ts`/`sender/ui/summary-panel.ts` instead of kept as a
separate box (the protocol version was removed again the same day — see
US-060's "Follow-up polish" note — since it duplicated the About/Diagnostics
area). The live summary now also owns a `beginTransfer()` method
(called when "Start Transfer" is pressed) that draws the fresh transfer ID
(US-044) and starts an independent SHA-256 digest of the exact payload about
to be sent — kept separate from the live preview's own debounced digest so
the broadcast can never start from a hash that does not match its bytes.
The transfer ID is now shown as a de-emphasized caption rather than a
regular field, since it matters far less than the rest of the summary (the
user's own assessment). See US-060's own superseding note for the other
side of this merge. `e2e/sender-payload-review.spec.ts` was removed; its
scenarios now live in `e2e/sender-live-payload-summary.spec.ts` and
`e2e/sender-payload-change-resets-transfer.spec.ts` (renamed from
`sender-payload-change-resets-review.spec.ts`, US-063). PRD's separate
_Sender Payload Review_ section was merged into _Sender Payload Feedback_.

**Edge cases from the Gherkin:** file payloads with no MIME type/name (already
modeled as `null` by US-020) render as literal "unknown" rather than a blank
field, so the review never silently omits a row. The SHA-256 field shows an
interim "Computing…" state before the digest resolves, since hashing a large
file is not instantaneous and the review must render immediately per PRD's
sequencing (preflight shown *before* transmission starts, not blocked on the
hash).

**Explicitly out of scope for this ticket:** the image thumbnail preview
(US-028, a separate story that also depends on US-021) and any elaboration of
the flashing note's wording for bystanders (US-029, also depends on US-021) —
this ticket's flashing note is the minimal text the Gherkin requires ("a note
warns that rapid flashing may occur during transmission").

**Open questions:** none — the ticket's AC and the PRD's "Sender Payload
Review" section agree on the field set, and the existing `Payload`/`review`
types already carry every value needed.

