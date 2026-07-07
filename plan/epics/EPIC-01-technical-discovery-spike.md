# EPIC-01: Technical Discovery Spike (QR + Fountain Coding)

**Status:** in-review — all child user stories (US-001–US-004) are complete;
awaiting review approval before merging `epic/01-technical-discovery-spike`
into main.

**Labels:** `epic`, `epic: discovery`, `priority: must`

## Summary

Before v1 implementation begins, complete and document a technical spike for the
QR and fountain-coding stack. The spike decides which libraries to adopt or
build, fixes the provisional protocol numbers, and produces a decision record.
Every other epic depends on the outcomes recorded here.

## Goal

Remove the largest technical unknowns so downstream epics can build on fixed
library choices and concrete preset values instead of placeholders.

## Scope

- Select or build the fountain-style erasure codec (permissive, no copyleft).
- Select the QR encoder and decoder libraries.
- Define initial QR capacities, frame rates, and ECC mappings for the Reliable,
  Balanced, Fast, and Maximum presets.
- Evaluate license, browser, offline-PWA, and performance risk.
- Publish a short decision record naming choices, rejected alternatives, and
  remaining risks.

## Out of Scope

- Production implementation of the codec or transfer pipeline.
- Calibration UI.

## Dependencies

- Blocks: EPIC-03, EPIC-04, EPIC-05, EPIC-06, EPIC-08.

## Child User Stories

- US-001 Evaluate and select the fountain erasure coding implementation
- US-002 Evaluate and select QR encoder and decoder libraries
- US-003 Define provisional preset parameter mappings
- US-004 Publish the technical discovery decision record

## References

- PRD: `src/docs/specs/prd.adoc` — _Required Technical Discovery_, _Dependency
  and License Policy_, _Erasure Coding_.
- arc42: `04_solution_strategy.adoc` — Technical Stack & Dependencies.
