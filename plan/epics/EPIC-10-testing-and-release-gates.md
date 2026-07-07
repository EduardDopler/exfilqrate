# EPIC-10: Testing & Release Gates

**Status:** todo

**Labels:** `epic`, `epic: testing`, `priority: must`

## Summary

Build the automated and manual gates that qualify a v1 release: the
transfer-pipeline test suite, recorded video fixture tests, and the documented
manual physical smoke checklist.

## Goal

Prove the transfer pipeline works end to end through code, recorded optical
fixtures, and a real screen-to-camera pass.

## Scope

- Automated tests: text/file transfer, progress grid, hash success/mismatch,
  protocol mismatch, missing/duplicate/out-of-order symbols, restart, reset,
  calibration storage/expiry.
- Recorded video fixture tests as release gates (QR text, QR file, degraded
  capture) with documented metadata.
- Manual physical smoke checklist for the official desktop-to-Android pairing.

## Out of Scope

- Feature implementation (covered by feature epics).

## Dependencies

- Depends on: EPIC-03..EPIC-09 (features under test); grows alongside them.

## Child User Stories

- US-053 Build the automated transfer-pipeline test suite
- US-054 Add recorded video fixture release-gate tests
- US-055 Document the manual physical smoke checklist

## References

- PRD: _Testing and Release Gates_.
- arc42: `04_solution_strategy.adoc` (Testing).
