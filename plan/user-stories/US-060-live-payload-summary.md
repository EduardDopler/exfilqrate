# US-060: Live payload summary with debounced SHA-256

**Status:** done

**Labels:** `user-story`, `epic: feedback`, `priority: should`, `area: ui`
**Epic:** EPIC-11
**Depends on:** US-019, US-020, US-041, US-057
**Blocks:** —

## Story

As a **sender**, I want to see the key facts about my payload as soon as I enter
text or select a file — before I start the transfer — so that I can confirm I
picked the right content and understand roughly how big the transfer will be.

## Context

Today these facts appear only in the preflight review, after Start is pressed
(see `sender/ui/review-panel.ts`). Surfacing them live gives immediate feedback.

The summary should show, updating as the input changes:

- character count (text) or file name (file),
- byte size,
- MIME type (file),
- estimated source symbols, computed exactly as
  `ceil(byteSize / deriveChunkSize(density, ecc))` (US-057),
- an estimated duration, reusing `estimateTransferSeconds` (US-026).

The SHA-256 is expensive to recompute on every keystroke, so it must be
**debounced** (computed on idle or after typing settles), not recomputed
per character. The estimate must be honest: `k` source symbols is exact, but the
total symbols to complete depends on receiver-side fountain overhead, so the
duration is explicitly approximate.

## Acceptance Criteria

```gherkin
Feature: Live payload summary

  Scenario: Summary appears on text entry
    Given the Sender screen
    When I type text into the payload input
    Then a live summary shows the character count, byte size, estimated source
      symbols, and an approximate duration

  Scenario: Summary appears on file selection
    Given the Sender screen
    When I select a file
    Then a live summary shows the file name, byte size, MIME type, estimated
      source symbols, and an approximate duration

  Scenario: SHA-256 is debounced
    Given I am typing into the payload input
    When characters change rapidly
    Then the SHA-256 is not recomputed on every keystroke, and it settles to the
      final value shortly after typing stops

  Scenario: Empty input shows no stale summary
    Given a summary is showing for previous content
    When I clear the input
    Then the summary is removed rather than showing stale figures
```

## References

- PRD: _Sender Payload Feedback_.
- System Use Cases: SI-1 (frame/symbol sizing).
- Use Cases: UC-01, UC-02.
- Related: US-021 (preflight review), US-026 (duration estimate),
  US-057 (derive chunk size), US-041 (SHA-256).

## Analysis (2026-07-10)

**Approach.** Split into a pure logic module (`sender/summary.ts`) and a
presentation module (`sender/ui/summary-panel.ts`), the same split every
other sender feature in this codebase uses (`review.ts`/`review-panel.ts`,
`settings.ts`/`settings-panel.ts`). `computePayloadSummary(payload, settings)`
is a pure, synchronous function reusing `deriveChunkSize` (US-057) for
`estimatedSourceSymbols = ceil(byteSize / chunkSize)` and
`estimateTransferSeconds` (US-026) for the duration — no new formula
introduced, both reused exactly as they already exist. `createLiveSummary`
wraps that with the debounced SHA-256: `update(payload)` recomputes the
summary and shows `hashStatus: {state:"computing"}` immediately, then
(re)starts a debounce timer via an injectable `Scheduler` (default real
`setTimeout`, matching `estimate.ts`'s injectable-clock convention) that
cancels any previous still-pending schedule — so rapid input changes never
queue multiple hashes, only the most recent one ever resolves (guarded by a
`generation` counter in case a stale scheduled callback still fires after a
newer `update()`).

**Wiring.** `sender/ui/payload-input.ts` gained an optional `onChange`
callback fired on every text/file change and on toggling between them —
never throwing (unlike `readPayload()`), reporting `undefined` for empty
input/no file/a build failure so the caller can clear the summary rather
than show stale figures. `screen.ts` wires this into `liveSummary.update`,
and also re-summarizes the current payload whenever settings change (a
different preset shifts the derived chunk size and duration estimate), so
the live figures can never drift from the active settings.

**TDD school: Chicago.** `summary.test.ts` drives the real
`computePayloadSummary`/`createLiveSummary` against a real settings fixture
(same fixture shape as `estimate.test.ts`) and a fake (non-real-time)
scheduler that captures every schedule/cancel call — this lets the debounce
behavior itself ("only the last scheduled digest ever fires") be asserted
deterministically without waiting on real timers or faking global time.
`hashPayload` runs for real (Node's WebCrypto), same as every other hashing
test in this codebase.

**Edge cases from the Gherkin.** "Summary on text entry" and "summary on
file selection" are both unit-tested (`computePayloadSummary`) and
e2e-tested (`e2e/sender-live-payload-summary.spec.ts`, real typed text and a
real selected file, asserting size/estimate fields render and the hash
settles away from "Computing…"). "SHA-256 is debounced" is unit-tested
directly against the fake scheduler (five rapid updates → five schedules,
four cancellations, only the final payload's hash ever resolves). "Empty
input shows no stale summary" is both unit-tested (`update(undefined)`
clears to `{status:"empty"}` and cancels any pending digest) and
e2e-tested (clearing the textarea hides the summary region).

**Presentation detail worth flagging for future tickets**: the summary
panel deliberately does NOT use `role="status"`/`aria-live` — the sender
screen already has one unscoped live region (its start/stop status
message), and this repo has hit the "two `role=\"status\"` regions make
`getByRole('status')` ambiguous" class of bug multiple times before
(EPIC-05, EPIC-08). Used `role="region" aria-label="Payload summary"`
instead, matching `review-panel.ts`'s own labelled-region pattern; no
Gherkin scenario here required a live announcement anyway.

**Open questions.** None. The debounce delay (400ms) is not spec-mandated
(the PRD says only "shortly after typing stops") — chosen and documented in
`summary.ts`, the same "PRD deliberately underspecifies this" situation as
US-026's duration-estimate formula.

## Superseding note (2026-07-15)

The user pointed out that this live summary and US-021's preflight review
showed almost the same facts twice, one right after the other, and asked
for a single merged box. `sender/review.ts`/`sender/ui/review-panel.ts`
(US-021) were removed; this module (`sender/summary.ts`) now also owns what
they provided — a `beginTransfer(previousTransferId?)` method that draws a
fresh transfer ID (US-044) and starts its own, independently-computed
SHA-256 digest once "Start Transfer" is pressed, kept separate from this
module's own debounced preview digest so a broadcast can never start from a
hash that does not match the bytes actually sent. `sender/ui/summary-panel.ts`
now also renders an image thumbnail (US-028) and a flashing-warning note
(US-029) — both shown as soon as the summary appears, not gated on Start —
and a de-emphasized transfer-ID caption once a transfer has begun.
`sender/ui/screen.ts` no longer creates a separate review controller at
all. See US-021's own superseding note for the other
side of this merge.

### Follow-up polish (2026-07-15, same day)

Four small fixes after the merge above, all user-requested:

1. **Dropped the protocol version from this box entirely** (it was briefly
   folded in by the merge above) — it is fixed for the whole running
   session and already shown in the About/Diagnostics area (US-050), so
   repeating it here was itself redundant.
2. **Fixed a layout shift when "Start Transfer" is pressed.** Two causes:
   (a) `.sender-screen--streaming`'s de-emphasis rule reduced `font-size` in
   addition to `opacity`, which reflowed the payload input/settings cards to
   a slightly smaller height — dropped the `font-size` change, keeping only
   `opacity`. (b) the transfer-ID caption only entered the DOM once a
   transfer began — now always rendered (with empty text until then) and
   given `min-block-size: 1lh` so its line is reserved up front and never
   shifts anything when its text appears.
3. **SHA-256 is now collapsed by default** to a 12-character prefix plus a
   "…" button (`payload-summary__hash-toggle`, `aria-expanded`/
   `aria-label="Show full SHA-256"`/`"Hide full SHA-256"`) that unfolds the
   full 64-character digest on click — local presentation state
   (`hashExpanded`) inside `summary-panel.ts`'s closure, reset whenever the
   underlying summary state actually changes so a stale expansion never
   survives past the value it was showing.
4. **Capitalized the Start/Stop Transfer button text** ("Start transfer" →
   "Start Transfer", "Stop transfer" → "Stop Transfer") in `screen.ts` and
   every e2e spec referencing it by accessible name.

**Real regression found and fixed while re-running the full e2e suite for
the above**: `e2e/sender-broadcast.spec.ts`'s "stops rendering once the
sender presses Stop" started failing consistently (not flaky — reproduced
on every run). Root cause was a latent bug from the merge itself (not from
items 1-4 above, just newly exposed by their timing): `screen.ts`'s
`beginBroadcastOnceHashed` subscribed to `liveSummary` and called
`onReady()` whenever `transfer.hashStatus.state === "ready"`, but never
unsubscribed itself after firing. The live preview's own debounced digest
(a separate, unrelated computation, scheduled back when the payload was
typed) can settle *after* the broadcast has already started — even after
it has been stopped — and since `update()` deliberately preserves an
already-begun `transfer` across that preview settling (so a begun transfer
survives an in-flight preview digest), that later, unrelated notify also
satisfied `transfer.hashStatus.state === "ready"` and silently restarted
the broadcast. Fixed by making `beginBroadcastOnceHashed` a true one-shot:
it now unsubscribes itself the instant it fires, so no later notify —
whatever triggers it — can ever call `onReady()` a second time for the
same `startTransfer()` call. Verified stable over 3 repeated runs after
the fix (previously failed 100% of runs, `--workers=1` and default both).
