# US-005: Scaffold the project and toolchain

**Labels:** `user-story`, `epic: foundation`, `priority: must`, `type: chore`
**Epic:** EPIC-02
**Depends on:** —
**Blocks:** every implementation story

## Story

As a **developer**, I want a scaffolded project with the agreed toolchain, so
that I can build, test, and lint the app from day one.

## Context

Stack per arc42: TypeScript strict, native HTML5/CSS/DOM (no framework), Vite
build, Vitest for unit/logic tests, Playwright for E2E/optical tests, Prettier
defaults, pnpm.

## Acceptance Criteria

```gherkin
Feature: Project scaffolding

  Scenario: The toolchain runs
    Given a fresh checkout
    When I install with pnpm and run the build, test, and lint scripts
    Then the app builds to static offline-ready assets via Vite
    And Vitest and Playwright run with a passing example test each
    And TypeScript runs in strict mode with no implicit any
    And Prettier formats with default settings
```

- Directory layout follows the arc42 building-block paths (`src/ui/`,
  `src/core/...`).
- CI-ready scripts: `build`, `test`, `test:e2e`, `lint`, `format`.

## References

- arc42: `04_solution_strategy.adoc` (Technical Stack), `05_building_block_view`.
- AGENTS.md: Code Style.
