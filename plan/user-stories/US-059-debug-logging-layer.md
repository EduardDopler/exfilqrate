# US-059: Opt-in debug logging layer

**Status:** done

**Labels:** `user-story`, `epic: feedback`, `priority: should`, `area: core`
**Epic:** EPIC-11
**Depends on:** US-005
**Blocks:** —

## Story

As a **developer diagnosing a failed transfer**, I want opt-in debug logging in
the browser console at the points where encoding and decoding can fail, so that
I can see why a transfer stalled instead of it failing silently.

## Context

The codebase repeatedly hides failures inside `catch` blocks: `broadcast-view`
silently skips a frame that will not encode, the receiver drops a QR decode that
throws, and protocol or checksum mismatches vanish without a trace. Every one of
these has cost real debugging time precisely because nothing was logged.

The logger must be off by default (no console noise in normal use) and opt-in,
for example via a `?debug` URL parameter or a `localStorage` flag. It is a
diagnostic aid, not a user-facing feature, and must never leak payload contents.

## Acceptance Criteria

```gherkin
Feature: Opt-in debug logging

  Scenario: Logging is silent by default
    Given the app is opened normally
    When a transfer runs and frames are encoded and decoded
    Then no debug messages are written to the console

  Scenario: Logging is enabled on request
    Given debug logging is enabled via the documented opt-in
    When a frame fails to encode, a frame fails to decode, a checksum fails, a
      protocol version mismatches, camera access fails, or verification passes
      or fails
    Then a namespaced, structured message describing the event is written to the
      console

  Scenario: Payload contents are never logged
    Given debug logging is enabled
    When any event is logged
    Then the log records metadata such as sizes, indices, and error names only,
      never the payload bytes or text
```

## References

- PRD: _Observability and Debugging_.
- arc42: `08_concepts.adoc` (cross-cutting logging), `05_building_block_view.adoc`.
- Related: US-024 (broadcast catch), US-031 (decode path), US-013 (checksum),
  US-051 (protocol mismatch), US-030 (camera), US-042 (verification).

## Analysis (2026-07-10)

**Approach.** Added a new mode-agnostic module, `core/log/`, following the
established `core/pwa`/`core/media` convention: reference the ambient global
(`location`, `localStorage`, `console`) directly and stub it in tests via
`vi.stubGlobal`, rather than threading a parameter through every call site.
`isDebugLoggingEnabled()` checks a `?debug` URL parameter first, then a
`localStorage` flag (`exfilqrate:debug === "true"`), both defensively
try/caught so an environment where `location`/`localStorage` throw (or are
absent) is read as "not enabled" rather than propagating an error.
`createLogger(namespace)` returns a `{ log(event, meta) }` that checks the
opt-in fresh on every call (so toggling it takes effect without recreating
any logger) and writes via `console.debug` only when enabled. `LogMeta`'s
type (`Record<string, string | number | boolean | undefined>`) makes it a
compile error to pass a `Uint8Array` or raw payload text as metadata,
enforcing the "never log payload contents" rule structurally, not just by
convention.

**Boundaries wired** (one `createLogger` call each, matching the ticket's own
boundary list): `sender/ui/broadcast-view.ts` (`"encode"`, in the existing
frame-encode `.catch()`), `receiver/ui/screen.ts` (`"decode"`, when
`decodeQrFrame` returns `undefined` for a scanned barcode), `core/protocol/checksum.ts`
(`"checksum"`, in `processFrame`'s existing mismatch branch), `receiver/compatibility.ts`
(`"protocol"`, when a header's protocol version disagrees with the receiver's own),
`core/media/index.ts` (`"camera"`, both `requestCameraStream` failure paths),
`receiver/verification.ts` (`"verification"`, both the pass and fail branch of
the SHA-256 comparison). Every one of these was already an existing
silent-catch or discriminated-result branch — no new control flow, no
behavior change, purely additive logging.

**TDD school: Chicago.** `core/log/index.test.ts` drives the real module
against stubbed globals (`vi.stubGlobal` for `location`/`localStorage`,
`vi.spyOn(console, "debug")` only to observe the call, not to fake
behavior) — no mocks of the module's own internals, matching every other
`core/*` test in this codebase (`core/pwa`, `core/media`).

**Edge cases from the Gherkin.** "Silent by default" and "payload contents
never logged" are both covered directly in `index.test.ts`; "enabled on
request" is covered per-mechanism (URL parameter, `localStorage` flag) plus
a defensive case (both globals throwing). The six failure/event boundaries
themselves already have their own passing test suites (`checksum.test.ts`,
`compatibility.test.ts`, `verification.test.ts`, `media`'s own tests) that
continued to pass unmodified after adding the logging call, confirming the
change is behavior-preserving there.

**Open questions.** None — the opt-in mechanism (URL parameter or
`localStorage` flag) was left to this ticket's own discretion per its
Context section ("for example"), and both were implemented since they are
cheap and cover different workflows (a debug link to share vs. a persistent
developer flag).

## Adjustment (2026-07-10): announce, three levels, and error-display logging

Four follow-on changes, all additive to the design above — no behavior
change to the opt-in mechanism itself:

1. **Self-announcing.** `main.ts` now calls
   `createLogger("app").log("debug-logging-enabled")` on startup — a no-op
   unless debug logging is on, so enabling it confirms itself immediately
   instead of leaving a developer wondering whether the flag took effect.

2. **Three log levels.** `Logger` gained `info()` and `warn()` alongside
   `log()` — same gating and namespaced shape, just `console.info`/
   `console.warn` instead of `console.debug`. `log` stays the default for
   routine events; `warn` is for anything worth a developer's attention.

3. **About/Diagnostics announced on startup.** `ui/diagnostics-panel.ts`
   now logs the same data it displays — app version, protocol version, and
   every probed capability — the moment it renders (which happens once, at
   startup, from `main.ts`). Levels follow the capability's own meaning:
   versions and an available, non-camera capability use `log`; an
   unavailable capability other than JAB (JAB is unavailable by design in
   v1, not a real gap) uses `warn`; camera is judged on its own — `info`
   when available (whether or not permission has been requested yet) and
   `warn` when blocked or unsupported, since a camera problem is the most
   actionable of the four for a developer.

4. **Displayed errors are logged.** Every panel that renders an `ERR_*`
   message into the DOM (protocol mismatch, competing transfer, hash
   mismatch, camera access denied/not-found in both the receiver screen and
   calibration sweep, no-reliable-calibration-config, calibration storage
   unavailable, stored-calibration-result missing/expired, JAB rejected,
   density-too-low, empty payload) now also calls a new shared
   `ui/error-log.ts::logDisplayedError(text)`, which warns via a `"ui"`-
   namespaced logger. This closes the last gap the original ticket left:
   user-visible errors are no longer silent even when debug logging is on
   but the developer was not watching the failing boundary directly.

No new story was opened for this — it is a direct extension of this
ticket's own scope (the opt-in logging layer), not a new capability.

