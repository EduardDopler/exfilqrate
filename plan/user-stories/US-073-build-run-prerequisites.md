# US-073: Document build/run prerequisites and optional docs toolchain

**Status:** todo

**Labels:** `user-story`, `epic: docs`, `priority: should`, `type: docs`, `area: core`
**Epic:** EPIC-13
**Depends on:** US-005
**Blocks:** —

## Story

As a **newcomer to the project**, I want a clear list of what I need to build and
run the app, so that I can set up quickly and without guessing at versions or
believing the documentation toolchain is required.

## Context

There is no root README describing prerequisites. `package.json` declares
`engines.node: ">=20"`, but Vite 8 requires a higher minimum (Node 20.19+ /
22.12+), so the declared range is slightly wrong. The e2e suite needs a browser
install step (`pnpm exec playwright install chromium --with-deps`).

Crucially, the documentation toolchain (docToolchain via `./dtcw` and its Java
dependency) must be documented as **optional** — it is needed only to regenerate
the arc42 HTML and is never required to build, run, or test the app itself.

## Acceptance Criteria

```gherkin
Feature: Build and run prerequisites

  Scenario: Prerequisites are documented
    Given a fresh clone
    When I read the README
    Then it lists the required Node version, pnpm, and the browser install step
      for e2e tests

  Scenario: engines matches the real minimum
    Given package.json
    When the Node engine range is checked
    Then it matches the actual minimum the toolchain (Vite) requires

  Scenario: Docs toolchain is clearly optional
    Given the prerequisites documentation
    When I read about docToolchain and Java
    Then it states they are optional and only needed to regenerate arc42 HTML,
      not to build, run, or test the app
```

## References

- PRD: _Deployment and Operation_.
- arc42: `02_architecture_constraints.adoc`, `07_deployment_view.adoc`.
- AGENTS.md, `package.json`.
