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

**Approach:** Scaffold a plain Vite + TypeScript (strict) project rooted at the
repository top level (`package.json`, `tsconfig.json`, `vite.config.ts`,
`playwright.config.ts` all at the root), keeping the existing `src/docs/`
docToolchain tree untouched. Application sources live under `src/` following
the arc42 building-block paths (`src/ui/`, `src/core/...`); `index.html` at the
root is the Vite entry point. Prettier is scoped by globs (and `.prettierignore`)
to the app source and config files so it never reformats the prose under
`src/docs/`, `plan/`, or `.agents/`.

**Affected files/modules (new):**
- `package.json`, `pnpm-lock.yaml`, `tsconfig.json` at repo root (single pnpm
  package; simplest option since there is only one JS project).
- `vite.config.ts` (Vitest config co-located via the `test` key, importing
  `defineConfig` from `vitest/config`), `playwright.config.ts`.
- `.prettierrc` is intentionally omitted per AGENTS.md ("Prettier for code
  formatting with default settings, no .prettierrc"); `.prettierignore` scopes
  the run.
- `index.html`, `src/main.ts`, and one placeholder module per building-block
  directory (`src/ui/`, `src/core/state/`, `src/core/io/`,
  `src/core/codec/erasure/`, `src/core/codec/qr/`, `src/core/media/`,
  `src/core/storage/`) so the layout exists from day one.
- `src/core/app-info.ts` + `src/core/app-info.test.ts` (Vitest example test).
- `e2e/example.spec.ts` (Playwright example test), kept top-level because E2E
  tests run against the served app and never ship in the bundle.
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

## Update (2026-07-07 12:00) — code-review refinements

Three changes from review, applied on the same epic branch:

- **Linting:** ESLint (and `typescript-eslint`/`@eslint/js`) was dropped in
  favour of `tsc --noEmit` as the `lint` script. Strict `tsc` already covers
  unused variables and type safety, so a separate linter added little to a
  no-framework project bound by the "minimal dependencies" rule. The earlier
  note about `eslint.config.js` above is therefore superseded.
- **Build target:** `tsconfig` `target`/`lib` moved from `ES2022` to `ES2024`
  for a modern PWA baseline.
- **Source layout:** adopted the hybrid layout recorded in arc42 ADR 6, now
  nested under `src/app/` to separate application code from the `src/docs/`
  documentation toolchain. `src/app/` holds a mode-agnostic `core/` (including
  a `protocol/` building block), thin `sender/` and `receiver/` orchestration
  layers, a shared `ui/` shell, and `index.html`/`main.ts`. Vite's root is
  `src/app/`, its build output still lands in `dist/` at the repo root, and
  `e2e/` stays top-level. This still satisfies the acceptance criterion that the
  layout follow the arc42 building-block paths, which were updated to match.
  The `src/…`-rooted paths named earlier in this analysis are superseded by
  their `src/app/…` equivalents.

