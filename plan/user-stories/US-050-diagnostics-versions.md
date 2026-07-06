# US-050: Show app and protocol versions in Diagnostics

**Labels:** `user-story`, `epic: compatibility`, `priority: must`, `area: ui`
**Epic:** EPIC-09
**Depends on:** US-005
**Blocks:** US-051

## Story

As a **user**, I want an About/Diagnostics area showing both versions, so that I
can diagnose mismatches and stale offline caches.

## Context

The app version (semantic) and protocol version (integer) are represented
separately and both shown in an About or Diagnostics area.

## Acceptance Criteria

```gherkin
Feature: Diagnostics area

  Scenario: Both versions shown
    Given the About/Diagnostics area
    When I open it
    Then the semantic app version and the integer protocol version are shown
      separately

  Scenario: Diagnose stale cache
    Given an offline PWA
    When I check versions
    Then the displayed app version helps diagnose a stale offline cache
```

## References

- PRD: _App and Protocol Versioning_.
- System Use Cases: SI-6.
- Use Case: UC-11.
