# US-052: Explain unavailable features and capabilities

**Status:** in-review

**Labels:** `user-story`, `epic: compatibility`, `priority: should`, `area: ui`
**Epic:** EPIC-09
**Depends on:** US-050
**Blocks:** —

## Story

As a **user**, I want unavailable features explained with recovery actions, so that
I understand why something does not work and how to fix it.

## Context

When a feature is unavailable — missing/blocked camera, missing Web APIs,
unavailable QR support, disabled JAB — the app must explain the state and, if
possible, the recovery action. In a future version, if the receiver does not
support a sender-selected feature, it must tell the user which compatible sender
settings to choose.

## Acceptance Criteria

```gherkin
Feature: Unavailable features

  Scenario: Explain an unavailable capability
    Given a required capability is missing or blocked
    When the user reaches the affected feature
    Then the unavailable state is explained
    And a recovery action is offered when one exists

  Scenario: Guide toward compatible settings
    Given a future receiver lacks support for a sender-selected feature
    When the mismatch is detected
    Then the receiver tells the user which compatible sender settings to choose
```

## References

- PRD: _Barcode Formats_, _Compatibility Requirements_.
- System Use Cases: SI-6.
- Use Case: UC-11.

## Analysis (2026-07-09 15:10)

**Approach.** Extend the Diagnostics area from US-050 with a capability list
covering exactly the four states SI-6's example schema names: camera,
required Web APIs, QR support, and JAB (`SYS-SI6-005`, UC-11 main scenario
step 4). New `core/capabilities/index.ts` (`probeCapabilities(): Promise<
CapabilitiesSnapshot>`), each field a `CapabilityStatus`
(`{available, explanation, recoveryHint?}`) — the same shape already used
implicitly by `CameraAccessDeniedError`/`UnsupportedFormatError` (code +
message + recovery hint), generalized so the Diagnostics area can render any
capability uniformly.

- **Camera**: checks `navigator.mediaDevices.getUserMedia` exists at all
  (else unavailable/unsupported browser). Where available, uses
  `navigator.permissions.query({name:"camera"})` — read-only, does **not**
  itself trigger a permission prompt (unlike actually calling
  `getUserMedia`, which would turn on the camera indicator just for opening
  Diagnostics) — to report `"denied"` as unavailable with recovery
  instructions; `"granted"`/`"prompt"`, or browsers without the Permissions
  API (for example Safari) at all, report available (permission is then
  requested for real only when Receiver mode starts, per US-030).
- **Required Web APIs**: checks `crypto.subtle.digest` (Web Crypto), the
  one API the whole integrity chain (US-041/US-042) cannot function
  without.
- **QR support**: checks `Worker` (the fallback path `qr-scanner` needs
  when the native `BarcodeDetector` is absent, ADR 5).
- **JAB**: always unavailable, reusing `settings.ts`'s exact existing
  wording ("JAB will arrive in a later version.") for consistency with
  US-027's sender-side explanation — no recovery action exists because this
  is a deliberate v1 scope choice, not a browser limitation (UC-11 BR-003).

`ui/diagnostics-panel.ts` (from US-050) gains a second `<dl>` listing all
four capabilities, populated asynchronously once `probeCapabilities()`
resolves (camera's permission check is the only async part).

**Second Gherkin scenario ("guide toward compatible settings") — deferred,
not implemented.** This describes "a *future* receiver" lacking support for
a sender-selected feature. v1 has exactly one receiver-supported barcode
format (QR; JAB is sender-side-disabled, US-027) and no feature-negotiation
mechanism at all, so there is no reachable state today where a receiver
observes a sender-selected feature it lacks — the scenario is explicitly
forward-looking (UC-10 BR-004, "in a future version"). Implementing
speculative guidance for a format that does not exist yet would be
over-engineering with nothing real to test. Documented here rather than
silently skipped: revisit once a second barcode format or negotiable
feature actually ships.

**TDD school.** Chicago (state-based): stub `navigator`/`crypto`/`Worker`
globals via `vi.stubGlobal`, the established pattern from `core/media`/
`core/pwa`/`delivery.ts`'s `supportsImageCopy`, and assert the returned
`CapabilityStatus` for each capability and probe path.

**Edge cases.** Camera: no `mediaDevices` at all; Permissions API absent;
permission `"denied"`; permission `"granted"`/`"prompt"`. Web APIs: present
vs. absent `crypto.subtle`. QR: present vs. absent `Worker`. JAB: always
unavailable regardless of environment. Diagnostics rendering itself is
scaffold-tested only via Playwright (same "Vitest logic-only" split as
US-050), since real browser capability differences cannot be forced from
Chromium alone — only the "always-unavailable" JAB row and the panel's
mere presence are asserted end-to-end; the rest is covered by
`capabilities.test.ts`.
