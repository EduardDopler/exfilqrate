# US-043: Show a Verified indicator with hash details

**Status:** in-review

**Labels:** `user-story`, `epic: integrity`, `priority: should`, `area: ui`
**Epic:** EPIC-07
**Depends on:** US-042
**Blocks:** —

## Story

As a **receiver**, I want a simple Verified indicator that can reveal the full
hash, so that I get a clear result without hash clutter but can inspect details.

## Context

The main UI shows Verified rather than the full hash. Tapping verification details
reveals the full hash and an option to copy it.

## Acceptance Criteria

```gherkin
Feature: Verified indicator

  Scenario: Show Verified, not the hash
    Given a verified payload
    When the result is shown
    Then the UI shows "Verified" rather than the full hash

  Scenario: Reveal and copy the hash
    Given the Verified result
    When I open verification details
    Then the full 64-char hash is revealed with an option to copy it
```

## References

- PRD: _Integrity and Delivery_.

## Analysis (2026-07-08 09:40)

US-042 (this epic, this branch) already renders "Verified" (not the hash) via
`src/app/receiver/ui/verification-panel.ts`'s status line, satisfying
scenario 1 as-is — this ticket adds scenario 2, the reveal-and-copy detail.

**Approach:** extend `verification-panel.ts` (no new module — this is
presentation-only, and the existing panel already owns the verified-state
rendering) with a native `<details>`/`<summary>` disclosure, shown only while
`status === "verified"`: the `<summary>` is "Verification details", and the
revealed content is a `<dd>`-style hash display plus a "Copy hash" `<button>`
calling `navigator.clipboard.writeText(hash)`. `<details>` is the standard
accessible HTML disclosure widget (keyboard/screen-reader support built in,
no ARIA or JS needed for the open/close mechanics itself) — no need for a
custom popover or dialog for a simple inline reveal.

**Copy feedback:** `navigator.clipboard` may be undefined in insecure
contexts or unsupported browsers; guard with `navigator.clipboard
?.writeText`. On success, briefly changes the button's own text to "Copied"
(reverted after a couple of seconds) so the action has visible feedback
without an extra live region.

**TDD school / test strategy:** this module is DOM/browser-API-dependent
presentation, so per AGENTS.md it is Playwright-covered, not Vitest (matches
every other `ui/*-panel.ts` in this codebase — none carry a `.test.ts`).
However, reaching an actual `"verified"` state end-to-end requires a real
optical round trip (camera capture of genuinely rendered QR frames), which —
per the precedent set throughout EPIC-06 (`aiming.ts`, `collection.ts`,
etc.) and recorded in repo memory — is explicitly out of scope until
EPIC-10's US-054 (recorded video fixtures); Chromium's fake-camera device
cannot project the page's own rendered frames as its video input. Real
logic-level coverage of the verified/failed transitions already exists in
`verification.test.ts` (Vitest, US-042). This ticket's e2e spec therefore
covers only the reachable DOM scaffolding — the details disclosure stays
absent/hidden while unverified, consistent with `receiver-verification.spec.ts`
and every other EPIC-06/07 receiver spec.

**Edge cases from the Gherkin:** hash never rendered in the collapsed
summary state (only "Verified"); revealed value must be the exact 64-char
hex string, not a truncated/formatted one, so a future manual/automated
smoke check (US-055) can compare it byte-for-byte against the sender's
review panel value.

**Open questions:** none.
