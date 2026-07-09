# US-047: Store the last calibration result locally

**Status:** in-review

**Labels:** `user-story`, `epic: calibration`, `priority: should`, `area: storage`
**Epic:** EPIC-08
**Depends on:** US-046
**Blocks:** US-048

## Story

As a **calibrator**, I want my last calibration result stored locally, so that I
can reuse it later without re-running the sweep.

## Context

The app may remember the last calibration result in localStorage, storing only
allowlisted non-sensitive fields and never payload content, real transfer
metadata, or camera frames.

## Acceptance Criteria

```gherkin
Feature: Calibration storage

  Scenario: Store allowlisted fields only
    Given a successful calibration result
    When it is stored under key exfilqrate_calibration_v1
    Then only timestamp, device label, protocol version, barcode format, frame
      rate, ECC, density, decode rate, throughput, and recommendation are written

  Scenario: Never store sensitive data
    Given any calibration write
    When storage occurs
    Then no payload content, real transfer metadata, or camera frames are stored

  Scenario: Storage unavailable
    Given localStorage is blocked or over quota
    When a write is attempted
    Then result ERR_STORAGE_UNAVAILABLE is surfaced gracefully
```

## References

- PRD: _Calibration Storage_.
- System Use Cases: SI-2, `ERR_STORAGE_UNAVAILABLE`.
- arc42: `04_solution_strategy.adoc` (Non-Intrusive Local Persistence).

## Analysis (2026-07-09 15:30)

**Approach.** `core/storage/index.ts` (the placeholder already named this
ticket) implements SI-2's schema and write path directly: `CalibrationStorageRecord`
mirrors SI-2's JSON schema field-for-field (`v`, `timestamp`, `deviceLabel?`,
`format`, `frameRate`, `eccLevel`, `symbolDensity`, `measuredDecodeRate`,
`estimatedThroughputBps`, `recommendedPreset`), written under the literal key
`exfilqrate_calibration_v1`. `writeCalibrationResult(record)` wraps
`localStorage.setItem` in a try/catch and returns `{ok:true} | {ok:false,
code:"ERR_STORAGE_UNAVAILABLE"}` rather than throwing (SI-2's "log a debug
warning and continue" / "surfaced gracefully" requirement) — same
"reference the global directly, stub via `vi.stubGlobal` in tests"
convention as `core/pwa`/`core/media`.

**Reading SI-2's `"v"` field**: the JSON schema names it just `"v"` with no
description beyond `integer, minimum 1` and — notably — the schema has *no*
separate `protocolVersion` property, even though the entity model's `C-10`
constraint requires expiry to key off a stored protocol version. Since no
other field can serve that role, `v` is read here as *the protocol version
this record was captured under* (not a document/schema version — that
distinction is already the storage *key*'s own `_v1` suffix). Documented
here since it is the only place this ambiguity is resolved.

**Ticket boundary vs. US-048**: this ticket implements only the write path
and the allowlist guarantee (mapping a `CalibrationRecommendation`, US-046,
to a `CalibrationStorageRecord`, then writing it) — reading, expiry, and
"reuse" UI belong to US-048 (`Depends on: US-047`), so no
`readCalibrationResult` exists yet. `calibration/storage.ts` adds
`toStorageRecord(recommendation, options)`, returning `null` for a
`"none-reliable"` recommendation (no `CalibrationResult` exists to store,
matching the entity model's "produces zero or one" relationship) — this
keeps `core/storage` itself mode-agnostic (it only knows the JSON shape and
the localStorage key), while the calibration-domain mapping (which needs
`CalibrationRecommendation`, `PresetName` from `sender/settings`, and
`getProtocolVersion()`) lives in `calibration/`. Wired into
`receiver/ui/calibration-panel.ts`'s "Finish sweep" handler: a successful
recommendation is written immediately; `{ok:false}` shows a small, explicit,
non-blocking `ERR_STORAGE_UNAVAILABLE` note next to the recommendation
(transfers still proceed using default presets, unaffected).

**TDD school.** Chicago: a fake `localStorage` (`vi.stubGlobal`) with real
`getItem`/`setItem`, plus one variant whose `setItem` throws
`QuotaExceededError`-shaped `DOMException` to exercise the unavailable path.

**Edge cases from the Gherkin.** Only the allowlisted keys are ever present
in the written JSON (asserted by parsing what was actually written, not just
trusting the TypeScript type). Storage-unavailable is surfaced, not thrown.

**Open questions.** None blocking.

