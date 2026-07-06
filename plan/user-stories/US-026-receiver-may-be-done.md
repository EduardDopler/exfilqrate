# US-026: Signal that the receiver may be done

**Labels:** `user-story`, `epic: sender`, `priority: should`, `area: ui`
**Epic:** EPIC-05
**Depends on:** US-024, US-033
**Blocks:** —

## Story

As a **sender**, I want an unobtrusive hint after the estimated finish time, so
that I know when I might stop without assuming success.

## Context

About 20% after the estimated finish time, the sender shows an unobtrusive message
that the receiver may be done, clearly stating only the receiver can confirm
completion.

## Acceptance Criteria

```gherkin
Feature: Receiver-may-be-done hint

  Scenario: Hint appears after the estimate
    Given a transfer with a theoretical preflight estimate
    When about 20% more than the estimated finish time has elapsed
    Then an unobtrusive message appears that the receiver may be done

  Scenario: No false confirmation
    Given the hint is shown
    When I read it
    Then it clearly states that only the receiver can confirm successful completion
```

## References

- PRD: _Sender Transmission Behavior_.
