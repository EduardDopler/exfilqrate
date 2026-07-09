# US-049: Handle no reliable configuration found

**Status:** in-review

**Labels:** `user-story`, `epic: calibration`, `priority: could`, `area: ui`
**Epic:** EPIC-08
**Depends on:** US-046
**Blocks:** —

## Story

As a **calibrator**, I want a clear outcome when no configuration is reliable, so
that I know to improve conditions rather than assume a bad result.

## Context

Calibration may find no reliable configuration under current conditions.

## Acceptance Criteria

```gherkin
Feature: No reliable configuration

  Scenario: Report no reliable config
    Given a completed sweep under poor conditions
    When no configuration meets the reliability threshold
    Then result ERR_NO_RELIABLE_CONFIG is shown
    And guidance suggests improving lighting, distance, or steadiness
```

## References

- PRD: _Calibration Requirements_.
- System Use Cases: `ERR_NO_RELIABLE_CONFIG`.

## Analysis (2026-07-09 16:30)

**Approach.** US-046's `computeOutcome` already produces a
`{kind: "none-reliable"}` recommendation whenever no configuration clears
`RELIABLE_DECODE_RATE_THRESHOLD` — this ticket promotes that outcome to a
first-class, named result code rather than an inline UI string: added
`ERR_NO_RELIABLE_CONFIG` and `NO_RELIABLE_CONFIG_GUIDANCE` (UC-08 extension
4a's wording: improve lighting, distance, or steadiness) as exported
constants from `calibration/measurement.ts`, matching this codebase's
established pattern of named, exported result-code constants
(`ERR_DENSITY_TOO_LOW`, `ERR_UNSUPPORTED_FORMAT`, and so on) rather than
hard-coded strings duplicated between logic and presentation.
`receiver/ui/calibration-panel.ts` (already built for US-046) now imports
both instead of its own local copy.

No new state was needed: `no-reliable-setting` was already a distinct,
tested `CalibrationRunStatus` outcome (US-046's state machine). This
ticket's job is entirely about (a) the correctness guarantee — a sweep
where no configuration clears the threshold, even one with some partial
success everywhere, must still report failure rather than picking the
"least bad" option — and (b) the guidance text.

**TDD school.** Chicago, extending the existing `measurement.test.ts` real
object/no-mocks style: a new scenario feeds one (of three) frames to every
configuration, a uniform 33% decode rate nowhere near the 90% threshold, and
asserts the outcome is still `none-reliable`, not a best-of-a-bad-bunch
pick.

**Edge cases from the Gherkin.** Confirmed a mixed partial-success sweep
(not just an all-zero one) still correctly reports no reliable
configuration — the more interesting case, since an all-zero sweep passing
was already implicitly covered by US-046's own tests.

**Open questions.** None blocking.

