# US-053: Build the automated transfer-pipeline test suite

**Labels:** `user-story`, `epic: testing`, `priority: must`, `type: test`
**Epic:** EPIC-10
**Depends on:** US-017, US-025, US-042, US-047
**Blocks:** —

## Story

As a **maintainer**, I want automated tests over the transfer pipeline, so that
regressions are caught before release.

## Context

v1 requires automated transfer-pipeline tests (Vitest for logic, Playwright for
DOM/optical where needed).

## Acceptance Criteria

```gherkin
Feature: Automated pipeline tests

  Scenario: Required coverage present
    Given the test suite
    When it runs
    Then it covers text transfer, file transfer, binary progress-grid behavior,
      SHA-256 verification success, hash mismatch failure, protocol version
      mismatch, missing/duplicate/out-of-order symbols, restart with a new
      transfer ID, New Transfer reset, reload/PWA state reset, and calibration
      storage with protocol-version expiry
    And all tests pass in CI
```

- Deterministic codec tests use fixed seeds.

## References

- PRD: _Testing and Release Gates_ (Automated Tests).
