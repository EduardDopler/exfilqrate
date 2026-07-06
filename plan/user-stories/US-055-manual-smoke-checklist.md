# US-055: Document the manual physical smoke checklist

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
