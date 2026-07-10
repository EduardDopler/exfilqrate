# US-072: Motion, success celebration, and accessibility

**Status:** todo

**Labels:** `user-story`, `epic: design`, `priority: could`, `type: safety`, `area: ui`
**Epic:** EPIC-12
**Depends on:** US-067
**Blocks:** —

## Story

As a **user**, I want motion used tastefully, success to feel rewarding, and the
app to stay accessible and safe, so that the experience is delightful without
being harmful or hard to use.

## Context

This ticket owns the cross-cutting polish: a clear, fun success moment (for
example a celebratory animation) on a completed transfer; tasteful transitions;
and the accessibility and safety guarantees that motion introduces. The flashing
QR stream carries a photosensitivity risk (the flashing warning is already
required, US-029), so `prefers-reduced-motion` must be honoured throughout, and
celebratory motion must degrade gracefully. Focus states, contrast, and keyboard
operability must hold in both themes.

## Acceptance Criteria

```gherkin
Feature: Motion, celebration, and accessibility

  Scenario: Success feels rewarding
    Given a transfer completes successfully
    When the success state appears
    Then it is celebrated in a clear, fun, non-disruptive way

  Scenario: Reduced motion is honoured
    Given the user prefers reduced motion
    When any animation would play, including the success celebration
    Then motion is reduced or removed while the meaning is still conveyed

  Scenario: Accessible in both themes
    Given light and dark themes
    When I navigate by keyboard and read the content
    Then focus is visible, contrast is adequate, and controls are operable
```

## References

- PRD: _Accessibility_, _Flashing Safety_, _Visual Design and Theming_.
- Use Cases: UC-05, UC-06.
- Related: US-029 (flashing warning), US-036 (glyph-plus-colour grid),
  US-067 (foundations/theming).
