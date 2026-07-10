# US-070: Style the Receiver screen

**Status:** todo

**Labels:** `user-story`, `epic: design`, `priority: could`, `area: ui`
**Epic:** EPIC-12
**Depends on:** US-067
**Blocks:** —

## Story

As a **receiver**, I want a screen that keeps the camera preview small and makes
progress the focus while receiving, then makes the received data the focus once
it succeeds, so that I always look at what matters most.

## Context

The receiver's camera preview need not be large. While receiving, the dominant
element is transfer progress (the grid, gauge, ETA, and decoded rate) plus
optional detail. On success — and once the camera is released (US-065) — the
dominant element becomes the received file or text and its interaction controls
(download, copy). Success must read as clearly successful and feel fun.

## Acceptance Criteria

```gherkin
Feature: Receiver screen styling

  Scenario: Progress-first while receiving
    Given a transfer is being received
    When I view the Receiver screen
    Then the camera preview is small and transfer progress is the dominant
      element

  Scenario: Result-first on success
    Given a transfer has succeeded
    When I view the Receiver screen
    Then the received text or file and its interaction controls are the dominant
      elements

  Scenario: Success feels clear and fun
    Given a transfer succeeds
    When the success state appears
    Then it is unmistakably a success and presented in a delightful way
```

## References

- PRD: _Visual Design and Theming_, _Delivery and Interaction_, _Progress and
  ETA_.
- Use Cases: UC-05, UC-06.
- Related: US-036 (progress grid), US-033 (progress/ETA), US-064 (decoded rate),
  US-065 (camera release), US-072 (success celebration).
