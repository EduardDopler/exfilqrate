# US-073: Document build/run prerequisites and optional docs toolchain

**Status:** in-progress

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

## Analysis (2026-07-10 09:00)

**Approach:** This is a docs/chore ticket (no application logic, no TDD split
needed — same treatment as US-055's `type: docs` ticket). Deliverables:

1. A root `README.md` (none exists yet) covering: what the project is (one
   line), prerequisites (Node version, pnpm, browser install for e2e),
   install/run/test/build commands (mirrors `package.json` scripts and the
   workspace tasks), and an explicit "optional" callout for docToolchain/Java
   (only needed to regenerate arc42 HTML).
2. Fix `package.json`'s `engines.node` from `">=20"` to the real minimum Vite 8
   needs. Checked `node_modules/vite/package.json`'s own `engines` field
   directly (source of truth, not guessed): `"node": "^20.19.0 || >=22.12.0"`.
   Copy that exact range verbatim rather than a rounded approximation.

**Affected files:** new `README.md` (repo root), `package.json` (`engines`
only).

**Docs gap check:** none found. `prd.adoc`'s _Deployment and Operation_
section (added when EPIC-13 was planned) already fully specifies this
ticket's requirements verbatim (Node version, pnpm, browser install step,
"engine range must match the real minimum", docToolchain/Java optional) — no
contradiction or missing requirement to reconcile. `02_architecture_constraints.adoc`
and `07_deployment_view.adoc` (this ticket's arc42 references) describe
constraints/deployment, not a build/run how-to, so no change needed there
either — the README is the correct, PRD-specified home for this content, not
a new arc42 section.

**TDD school:** not applicable — no executable logic changes. Verification is
`pnpm lint`/`pnpm test`/`pnpm test:e2e` staying green (engines range is a
metadata-only field, doesn't affect runtime behavior) plus a manual read-through
of the README against the three Gherkin scenarios.

**Edge cases from the Gherkin:** all three scenarios are documentation-shape
checks (prerequisites listed, engines matches real minimum, docs toolchain
called out as optional) — no runtime edge cases apply.

**Open questions:** none.
