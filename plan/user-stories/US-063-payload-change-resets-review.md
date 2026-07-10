# US-063: Payload change resets a stale review after Stop

**Status:** todo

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
