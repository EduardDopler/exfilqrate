# US-004: Publish the technical discovery decision record

**Status:** in-review

**Labels:** `user-story`, `epic: discovery`, `priority: must`, `type: docs`
**Epic:** EPIC-01
**Depends on:** US-001, US-002, US-003
**Blocks:** EPIC-03, EPIC-04, EPIC-05, EPIC-06

## Story

As the **project team**, I want a short decision record capturing the stack
choices and remaining risks, so that downstream implementation has a single
authoritative reference.

## Context

The spike output must be a short decision record that names the selected
libraries or build approach, records rejected alternatives, and states any
remaining implementation risks.

## Acceptance Criteria

```gherkin
Feature: Decision record

  Scenario: The record is complete
    Given the codec, QR libraries, and preset mappings are decided
    When the decision record is written
    Then it names the selected libraries or build approach
    And it lists rejected alternatives with reasons
    And it states remaining implementation risks
    And it records the provisional preset parameter table
```

- Stored as an architecture decision under `src/docs/arc42/chapters/09_*` or a
  linked ADR.
- Referenced by the affected epics.

## References

- PRD: _Required Technical Discovery_.
- arc42: `09_architecture_decisions.adoc`.

## Analysis (2026-07-07 11:45)

**Approach:** This is the closing spike/decision ticket for EPIC-01. The
deliverable is the decision record itself, not production code. US-001
(fountain codec), US-002 (QR encoder/decoder libraries), and US-003
(provisional preset mappings) each documented their own decision in the
ticket file; this ticket consolidates those three decisions, their rejected
alternatives, and their remaining risks into a single authoritative
architecture decision record, per the acceptance criteria and the ticket's
`References` pointer to `09_architecture_decisions.adoc`.

**Affected files:** `src/docs/arc42/chapters/09_architecture_decisions.adoc`
— added `ADR 5: QR and Fountain-Coding Technical Stack Selection`, following
the same `Status`/`Context`/`Decision`/`Consequences` structure as ADR 1–4,
with additional `Rejected alternatives` and `Remaining implementation risks`
bullet lists to satisfy this ticket's acceptance criteria explicitly. ADR 5
names the selected libraries (`luby-transform`, `qrcode`, `qr-scanner`),
lists every rejected alternative from US-001/US-002 with its rejection
reason, states the remaining risks carried from all three tickets, and
reproduces the provisional preset parameter table from US-003 in full
(including the 16-byte per-frame overhead reserve caveat).

**Traceability:** ADR 5 links back to US-001, US-002, and US-003 inline so a
reader can find the full research/rationale behind each summarized point.
Since EPIC-01's Dependencies section lists `Blocks: EPIC-03, EPIC-04, EPIC-05,
EPIC-06, EPIC-08`, those epics can now reference `09_architecture_decisions.adoc`
directly instead of the individual spike tickets.

**TDD school:** Not applicable — no production code is required for this
spike; it is a documentation-consolidation ticket.

**Open questions:** None blocking. As with US-003, the preset parameter table
and both library choices remain provisional/risk-flagged pending calibration
(US-045–US-048) and real-device measurement (US-016/US-017, US-030, US-034),
which ADR 5 states explicitly rather than presenting the decisions as final.
