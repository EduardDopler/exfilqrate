# US-001: Evaluate and select the fountain erasure coding implementation

**Labels:** `user-story`, `epic: discovery`, `priority: must`, `type: spike`
**Epic:** EPIC-01
**Depends on:** —
**Blocks:** US-016, US-017, US-018

## Story

As the **project team**, I want to choose (adopt or build) a permissively
licensed fountain-style erasure codec, so that the transfer pipeline has a proven
reliability core with no copyleft obligations.

## Context

v1 must use fountain-style erasure coding if a suitable implementation can be
found or built; RaptorQ is not mandatory. If none is suitable, v1 pauses rather
than shipping a repeated-indexed-chunk fallback. The codec must run in the
browser (TypeScript or WASM).

## Acceptance Criteria

```gherkin
Feature: Fountain codec selection

  Scenario: A suitable codec is chosen
    Given candidate fountain-style codecs have been surveyed
    When each is assessed for license, browser/offline fit, and behavior with
      missing, duplicate, and out-of-order symbols
    Then one implementation is selected or a build approach is defined
    And the choice carries no GPL/AGPL/LGPL or unclear-license obligations

  Scenario: No suitable codec exists
    Given no candidate meets the criteria
    When the evaluation concludes
    Then the finding is recorded and v1 implementation is paused per the PRD
```

- Evaluation covers text and binary payloads, deterministic unit-testability, and
  progress-grid support for directly received vs reconstructed symbols.
- TypeScript/WASM integration cost and decoder performance risk are documented.
- Outcome feeds the decision record (US-004).

## References

- PRD: _Erasure Coding_, _Required Technical Discovery_, _Dependency and License
  Policy_.
