# US-069: Style the Sender screen

**Status:** todo

**Labels:** `user-story`, `epic: design`, `priority: could`, `area: ui`
**Epic:** EPIC-12
**Depends on:** US-067
**Blocks:** —

## Story

As a **sender**, I want a screen that guides me from choosing content to starting
the transfer, then makes the QR codes the large, easy-to-scan focus, so that
sending is smooth and the receiver can capture the codes easily.

## Context

The Sender flow has a clear order: input selection (text or file) first, then
optional settings, then Start. Once broadcasting, the flashing QR codes become
the main optical element — large and easy to scan — while supporting information
(payload summary, sender progress gauge, offered rate, transfer details) stays
visible around it. Settings should be approachable, with advanced options behind
a toggle, and extra detail offered via tooltips rather than dense text.

## Acceptance Criteria

```gherkin
Feature: Sender screen styling

  Scenario: Input-first layout before start
    Given the Sender screen before a transfer
    When I view it
    Then payload input is the primary focus, with settings secondary and Start
      clearly available

  Scenario: QR codes dominate during broadcast
    Given a transfer is broadcasting
    When I view the Sender screen
    Then the QR element is large and easy to scan, while supporting information
      remains visible without crowding it

  Scenario: Extra detail on request
    Given supporting information is shown
    When I want more detail about a figure
    Then it is available via a tooltip or similar on-request affordance rather
      than always-on technical text
```

## References

- PRD: _Visual Design and Theming_, _Sender Settings_, _Sender Payload Feedback_.
- Use Cases: UC-01, UC-02.
- Related: US-060 (payload summary), US-061 (progress gauge), US-064 (offered
  rate), US-023 (advanced settings).
