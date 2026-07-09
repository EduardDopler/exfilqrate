# EPIC-10: Testing & Release Gates

**Status:** done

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

## Progress note (2026-07-09)

Branch `epic/10-testing-and-release-gates` off `main` (every dependency —
EPIC-03..EPIC-09 — already merged). Worked all three children in Must-table
order:

- **US-053** (in-review): audited existing coverage against every AC bullet
  (nearly all already satisfied by prior tickets' own tests) and closed the
  one real gap found — no full pipeline round trip had ever exercised a
  *file* payload end to end, only text. Added
  `src/app/receiver/pipeline.test.ts`.
- **US-054** (in-review): the PRD requires the fixtures themselves to be
  real camera-captured clips with real device/lighting metadata — a
  capability this automated environment does not have (same class of block
  as EPIC-08's US-056). Built and manually validated the full consuming
  test harness (`e2e/recorded-fixtures.spec.ts`,
  `e2e/fixtures/fixture-metadata.ts`, `e2e/fixtures/README.md`). The user
  then supplied all three real recordings from an actual desktop Chromium +
  Android Chromium pair (`qr-text-transfer`, `qr-file-transfer`,
  `degraded-partial-capture`), which now decode and verify for real through
  the unmodified receiver pipeline. A harness bug (camera override silently
  failing to install) was found and fixed against the first real fixture.
- **US-055** (in-review): documented the manual smoke checklist as
  `src/docs/specs/manual-smoke-checklist.adoc`, cross-linked from the PRD.

**EPIC-10 stays `in-progress`, not `done`** — all three children are now
`in-review` and await review approval, per this project's standing
convention (implement fully, mark `in-review`, wait for explicit approval
before `done` + merge).

**Approved 2026-07-09** ("Approved"). US-053, US-054, and US-055 marked
`done`; EPIC-10 itself marked `done`. All 12 epics reaching completion of
their currently-in-scope children — EPIC-10 is complete end to end (all
three children `done`, none blocked), joining EPIC-06, EPIC-07, EPIC-05, and
EPIC-09 as fully `done` epics in this project. Not yet merged into `main` as
of this note — see the top-level report for the exact merge commands.

## References

- PRD: _Testing and Release Gates_.
- arc42: `04_solution_strategy.adoc` (Testing).
