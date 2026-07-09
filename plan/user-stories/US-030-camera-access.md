# US-030: Grant camera access with recovery guidance

**Status:** done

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

## Follow-up fix (2026-07-09 18:30): release the camera on leaving Receiver mode

**Gap found (by the user, post-implementation, during EPIC-08 work):**
`requestCameraStream()` was requested once on entering Receiver mode but
never released on leaving it — switching to Sender mode left the camera
hardware capturing behind the hidden Receiver screen, a silent
resource/privacy issue. `receiver/ui/screen.ts` now stops the stream's
tracks and the scan loop when `appState`'s mode changes away from
`"receiver"` (a new `releaseCamera()`/`syncCameraForMode` pairing,
generalizing the pause/resume logic already added for calibration —
US-046), and requests a fresh stream on re-entering Receiver mode. An
in-progress calibration sweep is also cancelled (no recommendation from an
interrupted sweep, per UC-08's minimal guarantee) and its own camera
released the same way.

Updated SI-4 (`system-use-cases.adoc`) with `SYS-SI4-005`/`SYS-SI4-006` and
two new Gherkin scenarios covering both the mode-switch release and the
"only one camera session during calibration" invariant — this behavior had
no prior spec coverage at all. New e2e coverage in
`e2e/receiver-camera-access-granted.spec.ts` (release on mode switch,
re-request on return) and `e2e/receiver-calibration.spec.ts` (cancel +
release on mode switch mid-sweep). Full suite re-verified green (349 unit
tests, `tsc --noEmit`, prettier, 61 e2e tests).

