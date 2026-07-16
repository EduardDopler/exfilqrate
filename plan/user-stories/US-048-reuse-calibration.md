# US-048: Reuse the last calibration result with expiry

**Status:** done

**Labels:** `user-story`, `epic: calibration`, `priority: could`, `area: storage`
**Epic:** EPIC-08
**Depends on:** US-047
**Blocks:** —

## Story

As a **calibrator**, I want to reuse a stored calibration result until the protocol
changes, so that I can pick settings across sessions without re-sweeping.

## Context

Stored results expire only when the protocol version changes. Reuse is
display-only. If none exists, suggest running calibration.

## Acceptance Criteria

```gherkin
Feature: Reuse calibration

  Scenario: Reuse a valid result
    Given a stored result whose protocol version matches the current one
    When I open Settings or Calibration
    Then the stored recommendation is offered (display-only)

  Scenario: Expire on protocol change
    Given a stored result whose protocol version no longer matches
    When it is read
    Then it is treated as expired, the key is deleted, and re-calibration is
      suggested (ERR_CALIBRATION_EXPIRED)

  Scenario: No stored result
    Given no stored result exists
    When I open Settings or Calibration
    Then an informational note suggests running a calibration sweep, treating
      the absence as the normal optional state rather than an error
```

## References

- PRD: _Calibration Storage_.
- Use Case: UC-09.
- System Use Cases: SI-2, `ERR_CALIBRATION_EXPIRED`.

## Analysis (2026-07-09 16:00)

**Approach.** Adds `readCalibrationResult(currentProtocolVersion)` to
`core/storage/index.ts`, returning a discriminated
`{status:"valid", record} | {status:"expired"} | {status:"none"}`. Per SI-2's
processing rules: malformed JSON or a value failing schema validation is
treated exactly like "no result" — the key is deleted and `"none"` is
returned (silent recovery, UC-09 BR-001); a value whose `v` no longer
matches `currentProtocolVersion` is `"expired"` and the key is *also*
deleted (`C-10`, SI-2 rule 3) so a stale record cannot be read as valid
again later. A new `isCalibrationStorageRecord` runtime guard validates the
untrusted parsed JSON against SI-2's schema (type/enum/range checks per
field) before trusting it — mirrors this codebase's established "build vs.
validate untrusted input" split (`core/protocol`'s
`buildHeaderFrame`/`validateHeaderFrame`).

Reuse is display-only (UC-09's success guarantee): no "apply" action exists
anywhere in this ticket. The Calibrator reuses a shown recommendation simply
by manually picking that preset in the existing Sender settings UI
(US-022) — nothing here writes to `SenderSettings`.

**Where it's shown.** `receiver/ui/calibration-panel.ts` (the screen UC-09
calls "opens calibration") gains a "Last calibration result" block read once
at mount (and refreshed immediately after a new sweep's write, US-047, since
that sweep instantly becomes the new "last" result) — showing timestamp,
device label if present, protocol version, and the recommended preset or
explicit tuple when valid; `ERR_CALIBRATION_EXPIRED` guidance to re-run when
expired; and an informational "calibration is optional" note prompting a
first sweep when none exists. UC-09 says "Settings *or* Calibration" (either
satisfies it) — kept
to one surface (Calibration) rather than duplicating the same display logic
into `sender/ui/settings-panel.ts` with no new behavior, per KISS.

**TDD school.** Chicago: fake `localStorage` (`vi.stubGlobal`, same as
US-047), real read/write round trips, no mocks beyond the storage global
itself.

**Edge cases from the Gherkin.** Expired record's key is actually removed
(not just ignored) so a later mismatched read doesn't need to re-derive
expiry. A malformed/corrupted JSON blob (simulating something else having
written to the same key, or a future incompatible schema) is treated as "no
result", not as an error surfaced to the user.

**Open questions.** None blocking.

