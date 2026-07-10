# US-060: Live payload summary with debounced SHA-256

**Status:** todo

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
