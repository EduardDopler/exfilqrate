# US-004: Publish the technical discovery decision record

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
