# US-074: Add a documentation overview linking arc42 and all specs

**Status:** in-progress

**Labels:** `user-story`, `epic: docs`, `priority: could`, `type: docs`, `area: core`
**Epic:** EPIC-13
**Depends on:** US-073
**Blocks:** —

## Story

As a **reader of the project's documentation**, I want a single overview that
links every document, so that I can reach any artifact from one place instead of
guessing where things live.

## Context

arc42 (`src/docs/arc42/`) and the specs (`src/docs/specs/`) are separate
document trees built independently. Because asciidoctor `xref` only produces a
working hyperlink within a single rendered document, arc42's references to the
specs render as plain prose, not links — expected for two separate builds, not a
defect.

The fix is a documentation overview/index (for example `src/docs/index.adoc`)
that links the arc42 HTML plus every spec: the PRD, each use case, and the
supplementary documents (validation rules, state machines, entity model,
interface contracts). It becomes the single entry point to the documentation.

## Acceptance Criteria

```gherkin
Feature: Documentation overview

  Scenario: One index links every artifact
    Given the documentation overview
    When I open it
    Then it links the arc42 document and every spec, including the PRD, use
      cases, and supplementary documents

  Scenario: Overview is the entry point
    Given a reader new to the docs
    When they start from the overview
    Then they can reach any document without knowing its path in advance

  Scenario: Separate builds are explained
    Given the overview
    When I read it
    Then it notes that arc42 and the specs are separate documents, which is why
      it collects their links in one place
```

## References

- PRD, all use cases, and supplementary documents under `src/docs/specs/`.
- arc42: `src/docs/arc42/`.
- Related: US-073 (prerequisites and README).

## Analysis (2026-07-10 09:20)

**Approach:** Another `type: docs` ticket — no application logic, no TDD.
Deliverable is `src/docs/index.adoc`, a plain AsciiDoc file that lists links to
every document artifact in one place: the rendered arc42 HTML plus every
`.adoc` file under `src/docs/specs/`.

**Why AsciiDoc, and why not add it to docToolchain's `inputFiles`:** confirmed
by reading `docToolchainConfig.groovy` that only `arc42/arc42.adoc` is
currently built into HTML — the specs under `src/docs/specs/` are consumed as
plain source `.adoc` files, never rendered to their own HTML (this matches the
epic's "Out of Scope: rendering the specs as a single combined HTML build").
The overview is therefore a source-level index, not a new build target: it
does not need docToolchain (Java) to be useful, consistent with US-073 keeping
that toolchain optional. Kept as `.adoc` (matching every other file under
`src/docs/`) rather than Markdown, for consistency with its siblings — GitHub
and most editors render `.adoc` link lists as plain readable text either way.

**Affected files:**
- New `src/docs/index.adoc` — links grouped as: arc42 (the built HTML, with a
  one-line note on regenerating it per US-073), Product (PRD), Use Cases
  (UC-01..11), Supplementary documents (entity model, state machines,
  interface contracts, validation rules, actor/persona lists, manual smoke
  checklist).
- `README.md` (from US-073) — add a link to the new index now that it exists.
  Deliberately deferred adding this link during US-073 rather than
  referencing a file that didn't exist yet at that commit.

**Docs gap check:** none beyond the index itself — `prd.adoc`'s _Deployment
and Operation_ section already specifies this requirement; no arc42/spec
content needs rewriting (explicitly out of scope for this ticket).

**TDD school:** not applicable, same reasoning as US-073. Verification is a
manual check that every listed link resolves to a real file (all confirmed via
`list_dir` against `src/docs/specs/` and the arc42 build output path) plus the
project's standard `pnpm lint`/`pnpm test`/`pnpm test:e2e` staying green
(no code touched, so this is a no-op safety check).

**Edge cases from the Gherkin:** "separate builds are explained" — the index's
intro paragraph states explicitly that arc42 and the specs are independently
built documents and that's why their cross-references don't hyperlink across
each other, which is the reason this index exists.

**Open questions:** none.
