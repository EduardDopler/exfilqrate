# US-059: Opt-in debug logging layer

**Status:** todo

**Labels:** `user-story`, `epic: feedback`, `priority: should`, `area: core`
**Epic:** EPIC-11
**Depends on:** US-005
**Blocks:** —

## Story

As a **developer diagnosing a failed transfer**, I want opt-in debug logging in
the browser console at the points where encoding and decoding can fail, so that
I can see why a transfer stalled instead of it failing silently.

## Context

The codebase repeatedly hides failures inside `catch` blocks: `broadcast-view`
silently skips a frame that will not encode, the receiver drops a QR decode that
throws, and protocol or checksum mismatches vanish without a trace. Every one of
these has cost real debugging time precisely because nothing was logged.

The logger must be off by default (no console noise in normal use) and opt-in,
for example via a `?debug` URL parameter or a `localStorage` flag. It is a
diagnostic aid, not a user-facing feature, and must never leak payload contents.

## Acceptance Criteria

```gherkin
Feature: Opt-in debug logging

  Scenario: Logging is silent by default
    Given the app is opened normally
    When a transfer runs and frames are encoded and decoded
    Then no debug messages are written to the console

  Scenario: Logging is enabled on request
    Given debug logging is enabled via the documented opt-in
    When a frame fails to encode, a frame fails to decode, a checksum fails, a
      protocol version mismatches, camera access fails, or verification passes
      or fails
    Then a namespaced, structured message describing the event is written to the
      console

  Scenario: Payload contents are never logged
    Given debug logging is enabled
    When any event is logged
    Then the log records metadata such as sizes, indices, and error names only,
      never the payload bytes or text
```

## References

- PRD: _Observability and Debugging_.
- arc42: `08_concepts.adoc` (cross-cutting logging), `05_building_block_view.adoc`.
- Related: US-024 (broadcast catch), US-031 (decode path), US-013 (checksum),
  US-051 (protocol mismatch), US-030 (camera), US-042 (verification).
