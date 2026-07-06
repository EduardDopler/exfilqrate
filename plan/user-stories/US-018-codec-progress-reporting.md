# US-018: Report codec progress for the progress grid

**Labels:** `user-story`, `epic: codec`, `priority: should`, `area: core`
**Epic:** EPIC-04
**Depends on:** US-017
**Blocks:** US-033, US-036

## Story

As the **receiver UI**, I want the codec to report progress and distinguish
directly received from reconstructed symbols, so that I can drive the progress bar
and the color-coded grid.

## Context

The codec must support receiver progress reporting and, where the mode allows,
distinguish directly received (blue) from reconstructed (green) symbols.

## Acceptance Criteria

```gherkin
Feature: Codec progress reporting

  Scenario: Progress fraction available
    Given symbols are being collected
    When progress is queried
    Then the fraction of the payload recoverable so far is reported

  Scenario: Symbol origin distinguished
    Given a systematic coding mode
    When a source symbol is received directly versus reconstructed via repair
    Then each symbol's origin is reported for grid coloring

  Scenario: Graceful degradation
    Given a non-systematic mode
    When progress is reported
    Then it degrades to grey/green (missing/recovered) only
```

## References

- PRD: _Progress Visualization_.
- arc42: `05_building_block_view.adoc` (UI Rendering Core grid mapping).
