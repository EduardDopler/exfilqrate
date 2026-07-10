# EPIC-13: Developer & User Documentation

**Status:** in-progress (all children in-review — ready for review)

**Labels:** `epic`, `epic: docs`, `priority: should`

## Summary

Make the project easy to build, run, and navigate. Document the exact technical
prerequisites to develop and run the app — and make clear that the
documentation toolchain (docToolchain and its Java dependencies) is optional,
needed only to regenerate the arc42 HTML. Add a single documentation overview
that links every artifact, since arc42 and the specs are separate builds whose
cross-references do not render as hyperlinks.

## Goal

A newcomer can set up the project from the README alone and reach any document
from one index, without guessing at Node versions or believing the docs
toolchain is required to run the app.

## Scope

- A root README (or equivalent) listing build/run prerequisites: Node version,
  pnpm, and the browser install step for e2e tests.
- Tightened `engines` in `package.json` to match the real minimum Vite
  requires.
- An explicit statement that docToolchain and Java are optional and only needed
  to regenerate arc42 HTML.
- A documentation overview/index that links arc42 plus every spec (PRD, use
  cases, supplementary documents) as the single entry point.

## Out of Scope

- Rewriting existing spec or arc42 content beyond linking and prerequisite
  notes.
- Rendering the specs as a single combined HTML build (the overview links them
  as separate artifacts instead).

## Dependencies

- Depends on: EPIC-02 (toolchain and scaffold that the prerequisites describe).

## Child User Stories

- US-073 Document build/run prerequisites and optional docs toolchain
- US-074 Add a documentation overview linking arc42 and all specs

## References

- PRD: _Deployment and Operation_.
- arc42: `02_architecture_constraints.adoc`, `07_deployment_view.adoc`.
- AGENTS.md: _Key Documents_, _Conventions_.

## Progress note (2026-07-10)

Both children implemented on `epic/13-developer-and-user-documentation`, one
commit each: US-073 (root `README.md` + tightened `package.json` `engines`)
and US-074 (`src/docs/index.adoc`, linked from the README). Both set
`in-review`. 355 unit tests, `tsc --noEmit`, prettier, and 65 e2e tests all
green. No child remains `todo` — this epic is complete, pending review
approval before merging into `main`.
