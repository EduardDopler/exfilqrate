# US-037: Resolve a competing-transfer conflict

**Status:** in-review

**Labels:** `user-story`, `epic: receiver`, `priority: must`, `area: core`
**Epic:** EPIC-06
**Depends on:** US-031, US-025
**Blocks:** —

## Story

As a **receiver**, I want brief foreign frames ignored but sustained ones to prompt
a choice, so that I never silently lose progress when another transfer appears.

## Context

If frames from another transfer appear during an active receive, the receiver
warns the user and offers a choice only when meaningful. Brief accidental frames
must not silently discard progress.

## Acceptance Criteria

```gherkin
Feature: Competing transfer

  Scenario: Transient foreign frames ignored
    Given an active receive
    When a few intermittent frames with a different transfer ID appear
    Then they are ignored and current progress is preserved

  Scenario: Sustained foreign transfer prompts a choice
    Given an active receive
    When frames with a different transfer ID persist (more than 3 in a row)
    Then result ERR_COMPETING_TRANSFER prompts the user
    And options are: switch to the new transfer (set current aside) or continue

  Scenario: Switch to a restarted sender
    Given the sender restarted with a new transfer ID
    When I choose to switch
    Then stale partial data is set aside and the new transfer begins
```

## References

- PRD: _Receiver Transfer Detection_.
- Use Case: UC-07.
- System Use Cases: SI-1 (`SYS-SI1-005`), `ERR_COMPETING_TRANSFER`.

## Analysis (2026-07-08 10:20)

**Approach:** `collection.ts` (US-032) gained a fourth state,
`"conflict"`, and a `resolveConflict(choice)` method. Tracking moves
outside `TransferDetection`'s own "ignore a different id forever" policy
(US-031), which would otherwise swallow a genuinely competing sender's
header before this ticket's logic ever saw it: `detection.ts`'s decode +
checksum + structural + protocol-version gate was extracted into an
exported `decodeValidHeader`, reused directly by `collection.ts` so it can
apply its own, richer id-based policy instead of `TransferDetection`'s
simpler one. A `foreignId`/`foreignCount`/`foreignHeader` streak is tracked
across both header *and* data frames carrying an id different from the
active transfer; any current-transfer frame resets it. Once the streak
exceeds `FOREIGN_FRAME_THRESHOLD` (3, matching the "more than 3 consecutive
frames" wording in `system-use-cases.adoc`) **and** a full foreign header
has actually been seen (needed to be able to switch to it at all), the
state becomes `"conflict"`, exposing both the current and foreign headers.
`resolveConflict("continue")` returns to `"collecting"` with the *same*
decoder instance untouched (progress intact); `resolveConflict("switch")`
creates a *fresh* decoder for the foreign header (current progress set
aside, not merged — VR-08), matching "restart with a new transfer ID"
(AC scenario 3) with no special-casing, since a sender restart looks
identical to any other competing transfer id at this layer.
`ui/conflict-panel.ts` renders an `alertdialog` (hidden unless
`"conflict"`) with the two choice buttons; wired into `screen.ts` next to
the other panels.

**Reading "more than 3 consecutive frames" as either type, not just
headers:** the system use cases' Gherkin doesn't specify frame type, and
counting only header frames (which repeat far less often than data frames)
would make "sustained" detection unreasonably slow in practice; counting
any foreign-id frame (header or data) matches a real competing sender's
much higher data-frame rate while still requiring an actual header before
offering "switch" (there is nothing to switch *to* without one). This
mirrors the same kind of "spec reads either way; pick and document the
reading" resolution already used for `US-014`'s `headerInterval` semantics
(EPIC-03).

**TDD school:** Chicago (classical) — real sealed, serialized frames fed
through `feedFrame`/`resolveConflict`, asserting on real resulting state;
no collaborators mocked.

**Edge cases from the Gherkin and beyond:**
- Exactly 3 consecutive foreign frames do not trigger a conflict (the
  threshold is "more than 3"); the 4th does.
- A current-transfer frame arriving between foreign ones resets the
  streak, so genuinely brief/intermittent foreign frames never accumulate
  across gaps.
- `resolveConflict` on any state other than `"conflict"` is a no-op (safe
  to call defensively from the UI).
- "Switch" resets progress to a fresh decoder for the foreign transfer;
  "continue" preserves the exact progress fraction gained before the
  conflict was raised (verified by comparing `getProgress().fraction`
  before and after `resolveConflict("continue")`).
- Once `"conflict"`, further header/data frames are ignored entirely until
  the user resolves it (no silent auto-resolution).

**Open questions:** None blocking. `SYS-SI1-005`/`ERR_PROTO_MISMATCH`
extension 5a ("B has a mismatching protocol version: switching would be
blocked") is not implemented here — a foreign header failing
`isProtocolVersionCompatible` never passes `decodeValidHeader`'s gate at
all, so it can never even start a foreign-id streak or be offered as a
switch target, which already satisfies "blocked" by omission; a dedicated
user-facing explanation of *why* is UC-10/EPIC-09's scope (US-051).
