# US-050: Show app and protocol versions in Diagnostics

**Status:** in-review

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

## Analysis (2026-07-09 14:00)

**Approach.** Add a persistent, mode-agnostic "About / Diagnostics" `<details>`
disclosure (same native-disclosure pattern as the verification hash reveal,
US-043) mounted once in `main.ts`, always visible regardless of Sender/
Receiver mode. It shows two separate fields: the semantic app version and the
integer protocol version (SI-6 `SYS-SI6-001`, BR-001/BR-005).

- `core/app-info.ts` gains `getAppVersion(): string` and
  `getProtocolVersion(): number`. The app version is injected at build time
  via a Vite `define` (`__APP_VERSION__`, sourced from `package.json`'s
  `version` field) — the standard Vite pattern for exposing the package
  version to client code, and it works identically under `vite build`,
  `vite dev`, and `vitest run` since they all share `vite.config.ts`. This
  avoids importing `package.json` across Vite's `root` boundary
  (`src/app`) from application code. `getProtocolVersion()` simply
  re-exports `PROTOCOL_VERSION` from `core/protocol` (US-015) so callers
  have one place ("app identity") for both numbers.
- New `ui/diagnostics-panel.ts` (`renderDiagnostics(container)`): a
  `<details>/<summary>` with a `<dl>` listing "App version" and "Protocol
  version" as separate `<dt>/<dd>` pairs — never concatenated into one
  string, so the two versions stay visibly and structurally distinct
  (Gherkin: "shown separately").
- No DOM logic beyond static rendering, so per the project's established
  "Vitest logic-only, Playwright for DOM" split (AGENTS.md), only
  `getAppVersion`/`getProtocolVersion` get Vitest coverage; the panel itself
  gets a Playwright scaffold test (`e2e/diagnostics-versions.spec.ts`)
  asserting both fields are present and distinct, matching the existing
  convention for presentation-only UI modules (no matching `.test.ts`, e.g.
  `detection-panel.ts`, `progress-panel.ts`).

**"Diagnose stale cache" scenario.** No extra code is needed: the SW's
existing network-first/cache-fallback strategy (US-007) means whatever
`appVersion` this panel renders is always exactly the version of the bundle
currently executing, whether served fresh or from a stale cache — so a user
comparing what Diagnostics shows against the latest published version can
always tell a stale cache apart from a current one. This mirrors the
project's established practice of noting when a scenario is satisfied by a
design property rather than new code (e.g. US-029's flashing-warning ticket).

**TDD school.** Chicago (state-based): `getAppVersion`/`getProtocolVersion`
are pure, so tests assert on their return values directly with no mocks.

**Edge cases from the Gherkin.** "Both versions shown" (distinct `<dt>`
fields) and "helps diagnose a stale cache" (covered by the network-first SW
design, not new code) — both scenarios are covered as above.

**Open questions.** None — UC-11's fuller Diagnostics scope (capability
states, JAB, non-blocking update) is intentionally deferred to US-052 (and
US-010's update UI is already done in EPIC-02); this ticket's own Gherkin is
narrowly the two version fields.
