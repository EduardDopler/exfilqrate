# EPIC-09: Compatibility & Diagnostics

**Status:** done

**Labels:** `epic`, `epic: compatibility`, `priority: must`

## Summary

Make compatibility and unavailable features explicit. Surface app version and
protocol version, block receiving on protocol mismatch with clear guidance, and
explain unavailable states such as disabled JAB, missing Web APIs, or blocked
camera access.

## Goal

Let either actor diagnose why a transfer can or cannot proceed and what action
recovers it.

## Scope

- About/Diagnostics area showing semantic app version and integer protocol
  version.
- Protocol-mismatch block with both observed versions and recovery guidance.
- Detection and messaging for unavailable capabilities and features.

## Out of Scope

- The mismatch detection at frame level itself lives in EPIC-03; this epic
  surfaces and explains it.

## Dependencies

- Depends on: EPIC-02, EPIC-03.

## Child User Stories

- US-050 Show app and protocol versions in Diagnostics
- US-051 Block receiving on protocol mismatch with guidance
- US-052 Explain unavailable features and capabilities

## Progress note (2026-07-09)

All three child stories (US-050, US-051, US-052) are implemented, tested, and
committed on `epic/09-compatibility-and-diagnostics`. Approved by the user on
2026-07-09; all children and the epic itself are marked `done`. See each
ticket's own `## Analysis` section for implementation notes.

## References

- PRD: _Versioning_, _App and Protocol Versioning_, _Compatibility
  Requirements_.
- System Use Cases: SI-6.
- Use Cases: UC-10, UC-11.
