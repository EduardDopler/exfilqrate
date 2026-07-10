# US-068: Style the app shell and mode selection

**Status:** todo

**Labels:** `user-story`, `epic: design`, `priority: could`, `area: ui`
**Epic:** EPIC-12
**Depends on:** US-067
**Blocks:** —

## Story

As a **user opening the app**, I want a clear, welcoming shell and an obvious way
to choose Sender or Receiver, so that I immediately understand what the app does
and how to begin.

## Context

The shell hosts the app title, mode selection, the New Transfer action, the
update prompt, and the diagnostics disclosure. Mode selection is the first
decision a user makes and should be visually prominent and easy, favouring visual
cues over technical text. The diagnostics and update elements should be present
but unobtrusive.

## Acceptance Criteria

```gherkin
Feature: App shell styling

  Scenario: Mode choice is clear
    Given the app is opened
    When I view the shell
    Then choosing Sender or Receiver is visually prominent and easy to understand

  Scenario: Secondary actions are unobtrusive
    Given the shell
    When New Transfer, the update prompt, or diagnostics are present
    Then they are available but do not compete with the primary content

  Scenario: Shell adapts to theme and viewport
    Given the styled shell
    When the theme or viewport changes
    Then the shell remains coherent in light and dark modes and on small screens
```

## References

- PRD: _Visual Design and Theming_, _Operation Mode Selection_.
- Related: US-006 (mode selection), US-009 (New Transfer), US-050 (diagnostics).
