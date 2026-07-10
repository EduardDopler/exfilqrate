# US-074: Add a documentation overview linking arc42 and all specs

**Status:** todo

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
