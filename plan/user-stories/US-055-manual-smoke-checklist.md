# US-055: Document the manual physical smoke checklist

**Status:** in-review

**Labels:** `user-story`, `epic: testing`, `priority: must`, `type: docs`
**Epic:** EPIC-10
**Depends on:** US-024, US-038, US-040
**Blocks:** —

## Story

As a **maintainer**, I want a documented manual smoke checklist, so that a real
device pair validates v1 before release.

## Context

v1 requires a documented manual physical smoke checklist for the official pairing:
desktop Chromium sender, Android Chromium receiver, normal office lighting.

## Acceptance Criteria

```gherkin
Feature: Manual smoke checklist

  Scenario: Checklist covers required items
    Given the manual smoke checklist
    When it is followed
    Then it verifies one-time install/load then offline operation, text transfer,
      file transfer, progress and ETA, the binary progress grid, hash
      verification, explicit Copy/Save/Download after verification, the
      sender-side after-estimate message, and receiver guidance during aiming and
      stalls

  Scenario: Best-effort Safari noted
    Given Safari or iOS Safari testing
    When results are recorded
    Then they are best-effort observations, not pass/fail gates for v1
```

## References

- PRD: _Testing and Release Gates_ (Manual Physical Smoke Test).

## Analysis (2026-07-09)

**Approach**: this is a `type: docs` ticket with no production code — the
deliverable is the checklist document itself. Added
`src/docs/specs/manual-smoke-checklist.adoc`, a step-by-step numbered
checklist covering every bullet the Gherkin lists (one numbered item per
bullet, in the same order as the AC), plus a "Before You Start" setup
section (fresh install/clear cache, note app/protocol version from
Diagnostics, prepare test payloads) and a "Recording Results" section (what
to keep per release: pass/fail, notes, both devices' app/protocol/browser
versions) — details the AC implies ("a documented checklist" a real person
can actually follow) but doesn't spell out item-by-item. Cross-linked from
`prd.adoc`'s _Manual Physical Smoke Test_ section via `xref:`, matching how
other specs (e.g. UC-08) are cross-referenced from the PRD.

**Safari/iOS Safari** gets its own labelled section (`safari-best-effort`,
referenced via an anchor) making explicit that a Safari failure never blocks
a v1 release, satisfying the AC's second scenario directly.

**TDD school**: N/A — a documentation-only ticket has no automated test to
write; the "test" is a human literally following the checklist on real
hardware, which is out of scope for this automated session (same real-
hardware constraint noted for US-054, but here it doesn't block the
ticket's actual deliverable, since the deliverable IS the document, not a
completed run of it).

**Edge cases from the Gherkin**: both scenarios (full coverage list, Safari
best-effort) are directly satisfied by the document's structure — no
ambiguity requiring a design decision, unlike US-026/US-057's estimator
formulas.

**Open questions**: none.
