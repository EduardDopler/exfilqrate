# US-024: Broadcast the barcode stream

**Labels:** `user-story`, `epic: sender`, `priority: must`, `area: ui`
**Epic:** EPIC-05
**Depends on:** US-016, US-021, US-022, US-002
**Blocks:** US-031

## Story

As a **sender**, I want to start flashing QR frames and keep streaming until I
stop, so that a receiver can collect enough symbols at its own pace.

## Context

The sender begins displaying barcode frames on start and continues streaming
until the user stops or aborts, never assuming the receiver is finished.

## Acceptance Criteria

```gherkin
Feature: Barcode broadcast

  Scenario: Start streaming
    Given a reviewed payload and chosen settings
    When I press Start Transfer
    Then a random 32-bit transfer ID is generated
    And QR frames (interleaved headers and data) begin rendering immediately

  Scenario: Continuous streaming
    Given a transfer is streaming
    When time passes
    Then frames keep rendering until I stop or abort
    And the sender never assumes the receiver has finished

  Scenario: Render timing
    Given the configured frame rate
    When frames render
    Then each frame renders within a display refresh budget
```

## References

- PRD: _Sender Transmission Behavior_.
- System Use Cases: SI-1 (`SYS-SI1-001`).
- Use Case: UC-01.
