# US-067: Design foundations, tokens, and light/dark theming

**Status:** todo

**Labels:** `user-story`, `epic: design`, `priority: should`, `area: ui`
**Epic:** EPIC-12
**Depends on:** US-066
**Blocks:** US-068, US-069, US-070, US-071, US-072

## Story

As a **user**, I want the app to have a consistent visual language with light and
dark modes, so that it looks finished and is comfortable to use in any lighting.

## Context

Foundations come before per-screen styling. This ticket defines the design tokens
— colour, typography, spacing, radius, elevation, and motion — as CSS custom
properties, and wires **mandatory** light and dark themes that follow the system
preference and can be toggled. It is intentionally a foundation, not a final look:
concrete values may be refined by the later design pass, but the token structure
and theming mechanism are established here.

Contrast and reduced-motion are first-class: tokens must meet contrast targets in
both themes, and a reduced-motion path must exist for later screens to honour.

## Acceptance Criteria

```gherkin
Feature: Design foundations and theming

  Scenario: Tokens drive the styling
    Given the foundation styles
    When a screen is styled
    Then it uses shared tokens for colour, typography, spacing, and radius rather
      than ad hoc values

  Scenario: Light and dark modes both work
    Given the app
    When the system prefers dark, or the user toggles the theme
    Then the app renders a coherent light or dark theme with adequate contrast

  Scenario: Theme choice is respected
    Given a theme toggle
    When I choose a theme
    Then that choice is applied consistently across all screens
```

## References

- PRD: _Visual Design and Theming_, _Accessibility_.
- Skill: `modern-web-guidance`.
- Related: US-066 (design brief), US-072 (motion and accessibility).
