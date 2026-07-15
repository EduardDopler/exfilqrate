# US-063: Payload change resets a stale review after Stop

**Status:** done

**Labels:** `user-story`, `epic: feedback`, `priority: should`, `type: bug`, `area: ui`
**Epic:** EPIC-11
**Depends on:** US-021, US-025
**Blocks:** —

## Story

As a **sender who stopped a transfer and then edited the payload**, I want the
previous transfer's review and broadcast information to reset, so that what the
screen shows always matches the payload I now have.

## Context

After Stop, the preflight review and broadcast view retain the details of the old
payload. Editing the text or selecting a different file leaves that stale review
on screen until Start is pressed again, so the screen can show a size, hash, or
transfer ID that no longer matches the current input.

When the payload changes after a Stop, the stale review and any lingering
broadcast must reset. Where US-060's live summary exists, it already updates on
input change; this ticket ensures the heavier review/broadcast artifacts do not
linger with mismatched details.

## Acceptance Criteria

```gherkin
Feature: Payload change clears stale review

  Scenario: Editing text after Stop clears the old review
    Given a transfer was stopped and its review is still showing
    When I change the payload text
    Then the stale review and any lingering broadcast are cleared so nothing
      contradicts the new payload

  Scenario: Selecting a new file after Stop clears the old review
    Given a transfer was stopped and its review is still showing
    When I select a different file
    Then the stale review and any lingering broadcast are cleared

  Scenario: Starting again reviews the current payload
    Given the review was cleared after a payload change
    When I press Start
    Then the review reflects the current payload, with a fresh hash and transfer
      ID
```

## References

- PRD: _Abort and Restart_, _Sender Payload Feedback_.
- System Use Cases: SI-1.
- Use Cases: UC-03.
- Related: US-021 (payload review), US-025 (abort and restart),
  US-060 (live payload summary).

## Analysis (2026-07-10)

**Approach.** `sender/ui/screen.ts` already had two places that cleared
the review region (the empty-payload catch from US-021, and US-062's new
full-screen reset) with near-duplicate code; extracted a shared
`clearReview()` helper (cancels any pending "begin broadcast once hashed"
subscription, clears the region's DOM/ARIA attributes, and flips a new
`reviewShown` flag to `false`) and reused it in both places plus this
ticket's new third call site. `reviewShown` is the key addition: it lets
the payload-input's `onChange` handler (already wired for US-060's live
summary) tell "nothing to clear yet" (initial state, or already cleared)
apart from "a stale review from a stopped transfer" without inspecting the
DOM. The condition is deliberately `reviewShown && !broadcastView.isStreaming()`
— a change *after Stop* clears the stale review (this ticket's exact
scope), while a change *while still streaming* is left alone, since Stop is
the existing, explicit, deliberate way to end a broadcast (US-024/US-025)
and no Gherkin scenario here asks for editing to interrupt an active send.

**Wiring.** `renderPayloadReview`/`reviewShown = true` already ran inside
`startTransfer`; only needed to flip it back via `clearReview()`. No new
module, no logic-layer change — this ticket is entirely presentation
wiring in the one file that owns both the review lifecycle and the payload
input's change hook.

**TDD school:** e2e-first (Playwright), since the whole ticket is DOM
lifecycle/wiring with no new pure logic to unit-test in isolation — matches
the established convention that DOM-observable behavior in this codebase is
verified via Playwright, not jsdom-in-Vitest.

**Edge cases from the Gherkin.** All three scenarios have a direct e2e test
in `e2e/sender-payload-change-resets-review.spec.ts`: editing text after
Stop hides the stale review; selecting a different file after Stop hides
it too; starting again afterward shows a review reflecting the *current*
payload's byte size and a transfer ID that genuinely differs from the
stopped transfer's (reusing US-025's existing distinctness guarantee — no
new ID logic needed here).

**Open questions.** None.

### Superseding note (2026-07-15)

US-021's separate preflight review was folded into US-060's live summary
(see both tickets' superseding notes), which changed this ticket's
mechanism but not its outcome. There is no longer a separate review region
to show/hide — the one summary box stays visible and simply recomputes its
figures on every payload change (US-060's existing behavior). What used to
be `clearReview()`/`reviewShown` is now just: `sender/summary.ts`'s
`update()` always rebuilds its state from scratch, which naturally drops
the previous `transfer` (ID + hash) the moment the payload changes for any
reason — no separate flag or explicit clearing call needed. The distinct-
transfer-ID-on-restart guarantee (this ticket's third scenario) is
unchanged. Renamed `e2e/sender-payload-change-resets-review.spec.ts` to
`e2e/sender-payload-change-resets-transfer.spec.ts` to match (asserts the
de-emphasized transfer-ID caption disappears/reappears rather than a whole
region hiding).
