# US-029: Warn about rapid flashing

**Status:** done

**Labels:** `user-story`, `epic: sender`, `priority: should`, `area: ui`, `type: safety`
**Epic:** EPIC-05
**Depends on:** US-021
**Blocks:** —

## Story

As a **sender**, I want a clear note that rapid flashing may occur, so that I and
bystanders are not surprised or harmed by the transfer method.

## Context

The app must show a note that rapid flashing may occur because of the transfer
method.

## Acceptance Criteria

```gherkin
Feature: Flashing safety note

  Scenario: Flashing note shown before transmission
    Given the sender is about to start a transfer
    When the preflight or start control is shown
    Then a note warns that rapid flashing may occur during transmission
```

## References

- PRD: _Sender Payload Review_, _Security, Privacy, and Safety Requirements_.

## Analysis (2026-07-08 08:15)

**Approach:** No new implementation needed. US-021's preflight review
(`sender/ui/review-panel.ts`) already renders the exact note this ticket's
single Gherkin scenario asks for — "Warning: rapid flashing may occur during
transmission." — unconditionally, for every payload, alongside the review
fields. Comparing the two AC scenarios word for word confirms they describe
the same requirement (US-021's own scenario 3 is effectively identical to
this ticket's only scenario), and the PRD's _Security, Privacy, and Safety
Requirements_ section asks for nothing beyond that single note (no stronger
wording, no bystander-specific phrasing, no dismiss/acknowledge flow).

**Affected files:** `e2e/sender-payload-review.spec.ts` — added a `// US-029`
cross-reference comment on the existing test that covers this note, so the
requirement has explicit traceability to this ticket without duplicating a
test that already exists and already passes.

**TDD school:** N/A — no production code changed. Verified by re-running the
existing e2e suite (all 32 tests green) rather than writing new tests, since
the behavior was already fully tested under US-021.

### Superseding note (2026-07-15)

`sender-payload-review.spec.ts` was removed (US-021's superseding note); the
flashing note now renders unconditionally in `sender/ui/summary-panel.ts`
as soon as a payload is present, covered by
`e2e/sender-live-payload-summary.spec.ts`. This ticket's requirement is
unchanged — only shown earlier (before Start, not only after).

**Edge cases from the Gherkin:** None beyond what US-021 already covers — the
note appears for both text and file payloads, unconditionally.

**Open questions:** None.
