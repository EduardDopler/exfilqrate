# US-040: Deliver a verified file

**Status:** in-review

**Labels:** `user-story`, `epic: receiver`, `priority: must`, `area: ui`
**Epic:** EPIC-06
**Depends on:** US-042
**Blocks:** US-039

## Story

As a **receiver**, I want to save or download a verified file under its original
name, so that I keep exactly the bytes that passed the hash check.

## Context

After verification, offer Save/Download using the original file name when
available, subject to browser/OS sanitization. The app never auto-saves.

## Acceptance Criteria

```gherkin
Feature: File delivery

  Scenario: Save or download after verification
    Given a file payload passed hash verification
    When delivery is shown
    Then Save/Download is offered
    And the original file name is suggested when available

  Scenario: OS may sanitize the name
    Given a suggested Unicode file name
    When the browser or OS saves it
    Then name sanitization by the browser/OS is allowed

  Scenario: No auto-save
    Given verification succeeded
    When delivery is shown
    Then nothing is saved automatically
```

## References

- PRD: _Integrity and Delivery_ (other file), _Sender Payload Input_ (names).
- Use Case: UC-05.
- System Use Cases: SI-3.

## Analysis (2026-07-08 09:40)

**Approach:** Extend `src/app/receiver/delivery.ts` (built for US-038) with a
`suggestedFileName(header)` function: sanitizes `header.n` (the header
frame's original file name field, US-011) by replacing filesystem-illegal
characters (`/ \ : * ? " < > |`) with a dash — matching SI-3's "Filesystem
Sanitization" error-handling note ("the PWA sanitizes illegal characters to
dashes and lets the host OS finalize the name", UC-05 BR-006) — and falls
back to a fixed generic name (`"download"`) when `header.n` is absent
(UC-05 extension 11a, "Save or Download proceeds with a browser or OS
default name"). `delivery-panel.ts`'s `render()` gains a `header.pt ===
"file"` branch: builds a `Blob` from the reconstructed bytes using
`header.m` (falling back to `"application/octet-stream"` when the MIME type
is unknown) and offers only a Save/Download button (no read-only box, no
Copy — Copy for files is scoped to images only, US-039, not this ticket).

**Affected files:** `src/app/receiver/delivery.ts`,
`src/app/receiver/delivery.test.ts`, `src/app/receiver/ui/delivery-panel.ts`,
`e2e/receiver-delivery.spec.ts` (already covers the shared hidden-until-
verified scaffolding from US-038; no new e2e scenario is needed since a real
file transfer reaching "verified" needs a camera-captured round trip, out of
scope until EPIC-10's US-054).

**TDD school:** Chicago for `suggestedFileName` (real string inputs/outputs,
no mocks) — same style as `sanitizeFileName`-shaped pure functions elsewhere
in this codebase.

**Edge cases from the Gherkin:** "Save or download after verification" (file
name suggested when available); "OS may sanitize the name" (this ticket only
owns the *app-level* dash-sanitization step per SI-3 — final OS-level
sanitization is explicitly out of the app's control and is not something to
simulate or test here); "No auto-save" (Save/Download stays a click-only
action, same guarantee as US-038's).

**Open questions:** none.
