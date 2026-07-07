# US-010: Offer a non-blocking PWA update

**Status:** in-review
**Labels:** `user-story`, `epic: foundation`, `priority: should`, `area: pwa`
**Epic:** EPIC-02
**Depends on:** US-007
**Blocks:** —

## Story

As a **user**, I want to be told when a newer app version is available without
being interrupted, so that I can update at a safe time.

## Context

If the PWA detects a newer app version, it should offer a non-blocking update
action and must not interrupt an active transfer.

## Acceptance Criteria

```gherkin
Feature: Non-blocking PWA update

  Scenario: Update offered while idle
    Given a newer app version is available
    When I am not in an active transfer
    Then a non-blocking update action is offered

  Scenario: Update never interrupts a transfer
    Given a newer app version is available
    And a transfer is active
    When the update is detected
    Then the active transfer is not interrupted
```

## References

- PRD: _App and Protocol Versioning_.
- System Use Cases: SI-6 (`EVT_UPDATE_AVAILABLE`).

## Analysis (2026-07-07 15:35)

**Approach.** US-007's `sw.js` currently calls `self.skipWaiting()` on every
install, so a new service-worker version takes over as soon as it finishes
installing — the opposite of "non-blocking": it would silently start
answering fetches under a new cache/version with no user consent. Fix:

1. **`sw.js`**: drop the automatic `skipWaiting()`. A brand-new install (no
   prior controller) still activates immediately regardless — skipWaiting
   only matters for *replacing* an already-active worker, which is exactly
   the "there's an update" case we want to gate on user action. Add a
   `message` listener so the page can tell a waiting worker to
   `skipWaiting()` once the user opts in.
2. **`core/pwa/`**: extend `registerServiceWorker()` to detect the update
   case specifically — a worker reaching `installed` (or already `waiting`)
   *while `navigator.serviceWorker.controller` is already set* means an
   existing version is being replaced, not a first install. Report that via
   an `onUpdateAvailable(applyUpdate)` callback; `applyUpdate()` posts the
   `SKIP_WAITING` message. A `controllerchange` listener reloads the page
   exactly once, after the user has triggered `applyUpdate()`.
3. Add `createUpdateCoordinator()` (same subscribe/notify shape as
   `AppState`) so the update-available flag can reach the UI from the
   registration callback, and a pure `shouldOfferUpdate(transferActive,
   updateAvailable)` predicate — `true` only when idle — used both by the
   UI and unit-tested directly. This keeps the "must not interrupt a
   transfer" rule as a single, plainly-testable piece of logic rather than
   folding it into DOM code (keeps logic and presentation separate, per
   AGENTS.md).
4. **`ui/`**: `renderUpdateAction()` renders a button, hidden by
   `shouldOfferUpdate`, wired to both `appState` and the update coordinator
   so it reacts to either changing. The click handler re-checks
   `transferActive` before calling `apply()` as a defense-in-depth guard
   (mirrors how `AppState.selectMode` itself re-checks `transferActive`
   rather than relying solely on the UI disabling a button).

**Affected files/modules.**
- `src/app/public/sw.js` — drop auto-`skipWaiting()`, add `message` handler.
- `src/app/core/pwa/index.ts` + `index.test.ts` — update-detection wiring,
  `createUpdateCoordinator()`, `shouldOfferUpdate()`.
- `src/app/ui/index.ts` — `renderUpdateAction()`.
- `src/app/main.ts` — wire the coordinator, registration callback, and UI.
- `e2e/pwa-update.spec.ts` (new) — real-browser proof that an update is
  offered without an automatic reload.

**TDD school.** Chicago-school unit tests for all of the new `core/pwa`
logic, including the update-detection wiring: `ServiceWorkerRegistration`/
`ServiceWorker`/`ServiceWorkerContainer` are faked with real `EventTarget`
instances (available as a Node global, no jsdom needed) so `updatefound`/
`statechange`/`controllerchange` can be dispatched for real and asserted on
— this pins the exact detection algorithm without needing a browser. The
DOM-touching `renderUpdateAction()` stays Playwright-only, consistent with
the project's existing split (state coordinators unit-tested; DOM rendered
and interacted with only in Playwright).

**Edge cases from the Gherkin.**
- *Update offered while idle*: unit-tested via `shouldOfferUpdate(false,
  true) === true`, plus an e2e test that forces a real second `sw.js`
  version (via route interception + `registration.update()`) and asserts
  the update button becomes visible with no page reload happening on its
  own.
- *Update never interrupts a transfer*: unit-tested via
  `shouldOfferUpdate(true, true) === false`. A full e2e proof (toggling a
  real, UI-driven active transfer) isn't possible yet — no sender/receiver
  flow exists until US-019+ — so this scenario is covered at the unit level
  today; the same pure predicate will still apply once a real transfer
  exists, so the guarantee will not need revisiting.
- First-time install must never be mistaken for an update: unit-tested by
  asserting `onUpdateAvailable` is *not* called when a worker finishes
  installing with no prior `controller`.
- `controllerchange` must reload at most once, to avoid an update loop if
  the event fires more than once.

**Open questions.** None blocking. Flagged above: the "never interrupts a
transfer" scenario will get direct e2e coverage once a real transfer can be
started from the UI (post US-019/US-020).

