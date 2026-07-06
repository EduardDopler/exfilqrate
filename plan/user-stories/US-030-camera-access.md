# US-030: Grant camera access with recovery guidance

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
