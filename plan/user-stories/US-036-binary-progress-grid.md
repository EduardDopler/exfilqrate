# US-036: Show the binary progress grid

**Status:** done

**Labels:** `user-story`, `epic: receiver`, `priority: must`, `area: ui`
**Epic:** EPIC-06
**Depends on:** US-018, US-031
**Blocks:** —

## Story

As a **receiver**, I want a color-coded grid for file transfers, so that I can see
which symbols are received and reconstructed.

## Context

Binary/file transfers show a color-coded progress grid: grey missing, blue
directly received source symbols, green reconstructed symbols. Images are binary
during transfer. A non-systematic mode may degrade to grey/green.

## Acceptance Criteria

```gherkin
Feature: Binary progress grid

  Scenario: Grid colors reflect symbol state
    Given a file transfer in progress
    When symbols arrive
    Then missing symbols are grey, directly received source symbols are blue,
      and reconstructed symbols are green

  Scenario: Images use the grid during transfer
    Given an image file transfer
    When it is in progress
    Then it uses the grid (image preview only appears after verification)

  Scenario: Non-systematic degradation
    Given a non-systematic coding mode
    When progress is shown
    Then the grid degrades to grey/green only
```

## References

- PRD: _Progress Visualization_ (binary and file).
- arc42: `05_building_block_view.adoc` (UI Rendering Core grid mapping).

## Analysis (2026-07-08 10:15)

**Approach:** A thin `receiver/ui/progress-grid.ts` renders one `<span>`
cell per `collection.getProgress().origins` entry (US-018's
`SymbolOrigin`, already exposed via `TransferCollection.getProgress()` from
US-033), mapping `"missing"|"direct"|"reconstructed"` to grey/blue/green
CSS classes. The grid is shown only when the detected header's `pt` is
`"file"` — text payloads use the partial text preview instead (US-035), and
"images use the grid during transfer" (AC scenario 2) falls out for free
since an image *is* a file payload type at this layer; there is no
separate image-vs-generic-file distinction until after verification
(US-039's delivery/preview action). Re-renders on every collection
notification, which US-033 already made fire on every accepted data frame.

**"Non-systematic degradation" (AC scenario 3) needed no new code.** Per
EPIC-04's own design (`core/codec/erasure`), `SymbolOrigin` naturally never
produces `"direct"` if no degree-1 (systematic) block is ever fed to the
decoder — `origins` degrades to `missing`/`reconstructed` only, which the
grid renders as grey/green with no special-casing required. This was
already noted as a free consequence of that module's design in EPIC-04 and
is exercised indirectly by the grid simply rendering whatever
`origins` reports.

**TDD school:** Not unit-tested — like the rest of this receiver's DOM
wiring (`detection-panel.ts`, `progress-panel.ts`), this module is pure
presentation with no logic of its own to isolate; per AGENTS.md's
Vitest-logic/Playwright-DOM split, its only new state (color-class
mapping) is a static, trivial lookup table not worth extracting for a unit
test. The underlying `SymbolOrigin` derivation is already covered by
`core/codec/erasure`'s own tests (EPIC-04) and `receiver/collection.test.ts`
(US-032/US-033).

**Edge cases from the Gherkin and beyond:**
- The grid stays hidden entirely (not just empty) while `"waiting"` or
  while the detected transfer is a text payload.
- Full optical-channel coverage (a real file transfer actually rendering
  changing grid colors) is deferred to EPIC-10's recorded video fixtures
  (US-054), consistent with US-031/US-032/US-033's own notes; the e2e spec
  here only verifies the grid stays hidden absent a detected file transfer.

**Open questions:** None blocking.

## Reevaluation (2026-07-09)

Color alone did not survive contact with the unstyled app: with no CSS,
every cell looked identical (an empty `<span>`), so progress was invisible
regardless of the underlying class mapping. Added a distinct glyph per
`SymbolOrigin` — missing `○`, direct `◆`, reconstructed `●` — set as each
cell's `textContent` alongside its existing class, so state is legible
without relying on color at all.

Extracted the glyph/class mapping into a pure `computeGridCells(origins)`
function (no DOM), letting it be unit-tested despite this module's
DOM-heavy rest, per AGENTS.md's Vitest-logic/Playwright-DOM split. New
`progress-grid.test.ts` covers: the ○/◆/● mapping, the paired CSS classes,
and that cell count equals `origins.length` — confirming the grid's size
tracks the transfer's source symbol count `k` rather than a fixed constant
(so it scales with payload size).

Considered adding e2e coverage for the glyphs actually appearing in the
DOM, but decided against a new test-only seam (e.g. exposing a stub
collection on `window`) to drive it: every sibling receiver story
(US-031/032/033, US-038–043) hits the same wall — Chromium's fake camera
can't project our own rendered frames as its video source, so none of them
can reach `"collecting"`/`"complete"` in Playwright today — and all defer
that coverage to EPIC-10's recorded video fixtures (US-054) rather than
inventing a one-off mechanism. Kept consistent with that precedent; the
existing e2e spec's hidden-state assertion is unchanged.

