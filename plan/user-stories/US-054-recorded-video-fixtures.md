# US-054: Add recorded video fixture release-gate tests

**Labels:** `user-story`, `epic: testing`, `priority: must`, `type: test`
**Epic:** EPIC-10
**Depends on:** US-031, US-036, US-042
**Blocks:** —

## Story

As a **maintainer**, I want recorded optical fixtures as release gates, so that the
real screen-to-camera decode path is verified without manual runs.

## Context

Recorded video fixture tests are v1 release gates. Fixtures are short MP4/WebM
clips from the documented smoke setup, each with documented metadata.

## Acceptance Criteria

```gherkin
Feature: Recorded fixtures

  Scenario: Minimum fixture set gates release
    Given the fixture suite
    When it runs
    Then it includes a QR text transfer fixture, a QR binary file transfer
      fixture, and a degraded/partial capture fixture
    And it exercises text, file, and binary progress-grid behavior

  Scenario: Fixture metadata documented
    Given each fixture
    When it is added
    Then it documents payload type/description, expected result, expected SHA-256
      when applicable, sender settings, app and protocol versions, device/browser
      details, and lighting/capture conditions
```

## References

- PRD: _Testing and Release Gates_ (Recorded Video Fixtures).
