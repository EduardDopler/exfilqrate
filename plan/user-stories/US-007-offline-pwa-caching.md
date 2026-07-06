# US-007: Provide offline-capable PWA caching

**Labels:** `user-story`, `epic: foundation`, `priority: must`, `area: pwa`
**Epic:** EPIC-02
**Depends on:** US-005
**Blocks:** —

## Story

As a **user in a constrained environment**, I want the app to work offline after a
one-time load or install, so that I can transfer data without any internet
access.

## Context

The app must work offline after a one-time online load or installation, in both
sender and receiver modes, caching all required assets and libraries.

## Acceptance Criteria

```gherkin
Feature: Offline PWA

  Scenario: Works offline after first load
    Given I have loaded or installed the app once online
    When I go offline and reopen the app
    Then both Sender and Receiver modes are fully functional
    And all required assets and libraries load from cache

  Scenario: Caching never hides a version mismatch
    Given an offline cache is in use
    When app or protocol versions are displayed
    Then the cache does not obscure app version or protocol version mismatch
```

- Installable PWA manifest and service worker.

## References

- PRD: _Offline PWA_, _App and Protocol Versioning_.
- arc42: `04_solution_strategy.adoc` (Service Worker Resource Cache).
