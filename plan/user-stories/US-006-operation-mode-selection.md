# US-006: Select Sender or Receiver operation mode

**Labels:** `user-story`, `epic: foundation`, `priority: must`, `area: ui`
**Epic:** EPIC-02
**Depends on:** US-005
**Blocks:** US-019, US-030

## Story

As a **user**, I want to choose Sender or Receiver mode, so that the app shows me
the right controls for what I am doing.

## Context

The app must let the user choose Sender or Receiver mode, and mode switching must
be clear and reversible before a transfer starts.

## Acceptance Criteria

```gherkin
Feature: Operation mode selection

  Scenario: Choose a mode
    Given the app has loaded
    When I open it
    Then I can choose Sender mode or Receiver mode

  Scenario: Switch mode before a transfer
    Given no transfer has started
    When I switch between Sender and Receiver
    Then the switch is clear and reversible

  Scenario: Mode is committed during a transfer
    Given a transfer is active
    When I look for the mode switch
    Then switching is not offered until the transfer ends or is reset
```

## References

- PRD: _Operation Mode Selection_.
- Actor-Goal List: Choose Sender mode / Receiver subfunctions.
