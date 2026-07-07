# US-030: Grant camera access with recovery guidance

**Status:** in-review

**Labels:** `user-story`, `epic: receiver`, `priority: must`, `area: media`
**Epic:** EPIC-06
**Depends on:** US-006
**Blocks:** US-031

## Story

As a **receiver**, I want to grant camera access and get clear help when it fails,
so that I can start receiving or fix the problem.

## Context

Receiver mode requires camera access. If denied or unavailable, receiving is
impossible until fixed, and the app must show clear recovery instructions. No v1
fallback (uploaded/recorded video, still images) is provided.

## Acceptance Criteria

```gherkin
Feature: Camera access

  Scenario: Access granted
    Given Receiver mode
    When I grant camera access
    Then the live camera feed starts and receiving can begin

  Scenario: Access denied
    Given camera permission is denied
    When receiving is attempted
    Then result ERR_CAMERA_ACCESS_DENIED is shown with recovery instructions

  Scenario: No camera hardware
    Given no camera is available
    When receiving is attempted
    Then result ERR_CAMERA_NOT_FOUND is shown with guidance
    And no video/image upload fallback is offered
```

## References

- PRD: _Receiver Camera Access_.
- System Use Cases: SI-4, `ERR_CAMERA_ACCESS_DENIED`, `ERR_CAMERA_NOT_FOUND`.

## Analysis (2026-07-07 09:00)

**Approach**: Two-layer split, matching the codebase's existing pattern
(`core/pwa` wraps `navigator.serviceWorker`; this wraps
`navigator.mediaDevices`):

- `src/app/core/media/index.ts` — `requestCameraStream()` calls
  `navigator.mediaDevices.getUserMedia(...)` with the exact constraints
  object from SI-4 (`facingMode: "environment"`, width/height
  ideal/min, frameRate ideal/min, `audio: false`). Maps rejection
  `DOMException.name` to one of two typed errors carrying the spec's
  result code, user message, and recovery hint:
  - `CameraNotFoundError` (`ERR_CAMERA_NOT_FOUND`) for `NotFoundError` /
    `OverconstrainedError` / `DevicesNotFoundError`.
  - `CameraAccessDeniedError` (`ERR_CAMERA_ACCESS_DENIED`) for
    everything else (`NotAllowedError`, `PermissionDeniedError`,
    `SecurityError`, `NotReadableError` — camera in use by another app
    reads as "blocked" per the spec's user message — and the
    catch-all/unsupported-browser case where `navigator.mediaDevices`
    is missing entirely, since the spec's own wording for this code is
    "missing, blocked, or unsupported").
- `src/app/receiver/ui/screen.ts` — `renderReceiverScreen(container)`
  calls `requestCameraStream()` automatically on render (no explicit
  "start" button — SYS-SI4-001 says the request fires as soon as
  Receiver mode activates), attaches the stream to a `<video>` element
  once granted, and on error shows the message + recovery hint with the
  result code in a `data-result` attribute (mirrors the sender screen's
  `ERR_EMPTY_PAYLOAD` status pattern). No upload/recorded-video fallback
  UI is ever rendered, satisfying "no v1 fallback" by omission.
- `src/app/receiver/index.ts` barrel exports `renderReceiverScreen`;
  `main.ts` mounts it next to the sender screen, gated on
  `appState.mode === "receiver"` (same `hidden`-toggle pattern already
  used for the sender screen).

**TDD school**: Chicago (classical/state-based) for `core/media` —
stub only the one true collaborator at the system boundary
(`navigator.mediaDevices.getUserMedia`, via `vi.stubGlobal`, same
technique already used for `navigator.serviceWorker` in
`core/pwa/index.test.ts`) and assert on the real returned/thrown
values, no interaction mocking beyond that boundary. The DOM-wiring
screen itself is not unit tested — per AGENTS.md and this repo's
established split, DOM/browser-API behavior is covered by Playwright,
not jsdom-in-Vitest (Vitest env is `"node"`).

**Affected files**: new `src/app/core/media/index.ts` +
`index.test.ts`; new `src/app/receiver/ui/screen.ts`; edit
`src/app/receiver/index.ts` (barrel); edit `src/app/main.ts` (mount);
new `e2e/receiver-camera-access.spec.ts`.

**Edge cases from the Gherkin**:
- Access granted → live feed starts (video visible, status says
  granted).
- Access denied → `ERR_CAMERA_ACCESS_DENIED` + recovery instructions,
  no feed.
- No hardware → `ERR_CAMERA_NOT_FOUND` + guidance, no feed, and
  critically no upload/image fallback control appears anywhere in the
  DOM for either error case.

**Open questions**: none blocking. The 5-minute scan-loop-without-header
timeout and the actual canvas-based scan loop belong to US-031, not
this ticket.

