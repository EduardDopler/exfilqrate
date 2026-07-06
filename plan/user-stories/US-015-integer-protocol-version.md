# US-015: Carry and validate the integer protocol version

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
