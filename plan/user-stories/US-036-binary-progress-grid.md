# US-036: Show the binary progress grid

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
