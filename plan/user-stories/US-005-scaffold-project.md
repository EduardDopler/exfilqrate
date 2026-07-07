# US-005: Scaffold the project and toolchain

**Status:** in-review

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

## Analysis (2026-07-07 00:00)

**Approach:** Scaffold a plain Vite + TypeScript (strict) project at the
repository root's `package.json`/config level, with source code under
`src/app/` (kept separate from `src/docs/`, which holds the docToolchain
arc42/spec build). The arc42 building-block paths (`src/ui/`, `src/core/...`)
from `05_building_block_view.adoc` are nested under `src/app/` so that the
existing `src/docs/` docToolchain tree is untouched and Vite has a single
clean root to build from (`src/app/index.html` as entry point, `src/app/src/`
for TypeScript sources — matching arc42 paths `src/ui/`, `src/core/state/`,
`src/core/io/`, `src/core/codec/erasure/`, `src/core/codec/qr/`,
`src/core/media/`, `src/core/storage/`).

**Affected files/modules (new):**
- `package.json`, `pnpm-lock.yaml`, `tsconfig.json` at repo root (single pnpm
  workspace root; simplest option since there is only one JS package).
- `vite.config.ts`, `vitest` config (co-located in `vite.config.ts` via
  `test` key), `playwright.config.ts`.
- `.prettierrc` is intentionally omitted per AGENTS.md ("Prettier for code
  formatting with default settings, no .prettierrc").
- `eslint.config.js` for lint script (TypeScript strict + no-implicit-any is
  enforced primarily by `tsconfig.json`; ESLint adds general lint coverage).
- `src/app/index.html`, `src/app/src/ui/`, `src/app/src/core/...` per the
  building-block paths, with one placeholder module each so the directory
  layout exists from day one.
- `src/app/src/core/example.ts` + `src/app/tests/example.test.ts` (Vitest
  example test).
- `src/app/e2e/example.spec.ts` (Playwright example test).
- `.gitignore` already covers `node_modules/`, `dist/`,
  `playwright-report/`, `test-results/` — no changes needed.

**TDD school:** Not applicable in the strict red/green sense — this ticket is
infrastructure scaffolding (`type: chore`), not behavior. Per the prompt's
instruction for spike/decision-style tickets, the deliverable is a working
toolchain. I still write one minimal Vitest example test and one minimal
Playwright example test to satisfy the acceptance criteria
("Vitest and Playwright run with a passing example test each"), following
Chicago-style (state-based, no mocks needed for trivial pure functions).

**Edge cases from the Gherkin:**
- `pnpm install` must work from a fresh checkout (no dependency on globally
  installed tools beyond Node/pnpm).
- Build must produce static, offline-ready assets (Vite `build` output is
  self-contained, relative asset paths).
- `tsconfig.json` must set `"strict": true` and not otherwise relax
  `noImplicitAny`.
- Prettier must run with zero config overrides (default settings only).

**Open questions:** None blocking. Later tickets (US-006 onward) will flesh
out the placeholder modules; this ticket only needs the toolchain and
directory skeleton to exist and be provably functional.
