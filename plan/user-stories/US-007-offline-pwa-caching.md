# US-007: Provide offline-capable PWA caching

**Status:** in-review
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

## Analysis (2026-07-07 14:55)

**Approach.** Add a hand-written, dependency-free service worker
(`src/app/public/sw.js`) plus a web app manifest
(`src/app/public/manifest.webmanifest`) and icon, both served from Vite's
`publicDir` (copied verbatim to the build output, matching the `sw.js` /
`manifest.webmanifest` artifacts already named in
`07_deployment_view.adoc`). No PWA build plugin is added, per AGENTS.md
"minimal dependencies" / "no framework".

The service worker uses a **network-first, falling back to cache** fetch
strategy for same-origin GET requests: it always tries the network first and
only serves a cached response when the network fetch fails. This directly
satisfies the second Gherkin scenario — because a reachable network always
wins, a stale cache entry can never mask a newer app or protocol version;
the cache only supplies content once the device is genuinely offline. A
`CACHE_NAME` version string and an `activate` handler that deletes
non-matching caches gives a natural place to bump the cache when the SW
script itself changes (refined further, if needed, by the future US-010
non-blocking update prompt).

A small `registerServiceWorker()` wrapper
(`src/app/core/pwa/index.ts`) feature-detects `navigator.serviceWorker` and
registers `/sw.js`; `main.ts` calls it once at startup, alongside the app
manifest `<link>` and theme-color `<meta>` tags added to `index.html`.

**Affected files/modules.**
- `src/app/public/sw.js` (new) — runtime cache service worker.
- `src/app/public/manifest.webmanifest` (new) — installable PWA manifest.
- `src/app/public/icon.svg` (new) — manifest icon.
- `src/app/core/pwa/index.ts` + `index.test.ts` (new) — registration wrapper.
- `src/app/index.html`, `src/app/main.ts` — wire up manifest link and
  registration call.
- `e2e/offline-pwa.spec.ts` (new) — Playwright coverage for both scenarios.

**TDD school.** Split by testability, following the pattern already used for
US-006 (pure state logic vs. DOM rendering):
- `registerServiceWorker()` is small, pure feature-detection logic, so it
  gets a **Chicago-school** Vitest unit test (stub `navigator`, assert the
  real `register` call happens or is skipped) — written and run red before
  the implementation, per the project's Vitest-for-logic convention.
- The actual offline-cache behavior is inseparable from real browser Cache
  Storage, Service Worker, and network APIs (not pure logic), so it is
  covered end-to-end with Playwright instead of mocked in Vitest, matching
  AGENTS.md's "Vitest for unit tests (logic tests only); Playwright for
  E2E/DOM interactions."

**Edge cases from the Gherkin.**
- *Works offline after first load*: e2e test loads the page online, waits
  for `navigator.serviceWorker.ready`, reloads once more (still online) so
  the worker takes control and finishes caching, then flips the browser
  context offline and reloads again — asserting Sender/Receiver mode
  buttons stay visible and clickable.
- *Caching never hides a version mismatch*: e2e test deliberately poisons
  the cached document response (a fake "stale" body) and reloads while
  still online, asserting the poisoned content never appears and the real
  heading renders instead — proving the network-first strategy always
  prefers fresh content when reachable.

**Open questions.** None blocking. Note for later: US-010 (non-blocking PWA
update) will likely want to defer `self.skipWaiting()` / `clients.claim()`
until the user accepts an update prompt, rather than activating immediately
as done here for US-007's simpler first-cut behavior.

