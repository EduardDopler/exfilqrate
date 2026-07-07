# US-015: Carry and validate the integer protocol version

**Status:** in-review

**Labels:** `user-story`, `epic: protocol`, `priority: must`, `area: core`
**Epic:** EPIC-03
**Depends on:** US-011, US-012
**Blocks:** US-051

## Story

As the **receiver**, I want every frame to carry a single integer protocol
version that I match exactly, so that incompatible streams fail fast instead of
corrupting my decode pipeline.

## Context

The protocol uses a single integer compatibility version. Exact match is
required; any breaking change increments it.

## Acceptance Criteria

```gherkin
Feature: Protocol version

  Scenario: Every frame carries the version
    Given a frame is built
    When it is serialized
    Then it includes the integer protocol version

  Scenario: Exact match required
    Given a decoded frame's protocol version differs from the receiver's
    When the frame is validated
    Then the stream is treated as incompatible (see US-051)
```

## References

- System Use Cases: SI-1 (`SYS-SI1-004`).
- PRD: _Versioning_.
- arc42: `04_solution_strategy.adoc` (Failing Fast on Version Incompatibility).

## Analysis (2026-07-07 10:30)

**Approach.** Both `HeaderFrame` and `DataFrame` already carry a `v` field
(US-011, US-012), structurally validated there as a non-negative integer; this
ticket adds the single-integer *compatibility contract* on top: a
`PROTOCOL_VERSION` constant (the compiled system's own version, `1` for V1,
per ADR 4/VR-03) and `isProtocolVersionCompatible(frameVersion, localVersion =
PROTOCOL_VERSION)`, an exact-equality predicate. Keeping this as one small,
reusable, generic function (rather than baking it into `validateHeaderFrame`)
lets it serve two call sites that need the same rule for different reasons:
the receiver comparing an incoming header's `v` against its own compiled
version (`SYS-SI1-004`, US-051's `ERR_PROTO_MISMATCH`), and — per VR-04
("Consistent protocol version within a transfer") — a receiver comparing a
data frame's `v` against the active header's `v` it already accepted. Blocking
the receive sequence and rendering `ERR_PROTO_MISMATCH` is a receiver-side UI
concern (US-051) and stays out of this ticket's scope; this ticket only
supplies the pure predicate and the version constant every frame's structural
validators already check the *shape* of.

**Affected files.** New `src/app/core/protocol/version.ts` and
`version.test.ts`; barrel `index.ts` updated.

**TDD school.** Chicago — a pure equality predicate needs no collaborators.

**Edge cases from the Gherkin.**
- Exact match (`frameVersion === localVersion`) returns compatible.
- Any numeric mismatch, higher or lower, returns incompatible (no
  forward/backward-compatibility leeway per VR-03).
- Defaults to comparing against the exported `PROTOCOL_VERSION` constant when
  no explicit `localVersion` is given, so call sites don't have to import the
  constant separately just to use the default.

**Open questions.** None.
