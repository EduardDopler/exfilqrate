# US-044: Generate random high-entropy transfer IDs

**Status:** in-review

**Labels:** `user-story`, `epic: integrity`, `priority: must`, `area: core`
**Epic:** EPIC-07
**Depends on:** US-005
**Blocks:** US-024, US-037

## Story

As the **system**, I want random, high-entropy transfer IDs, so that concurrent or
successive transfers do not collide and the receiver can distinguish them.

## Context

Transfer IDs must be random with enough entropy to avoid accidental collision
during ordinary use (unsigned 32-bit per SI-1, provisional width).

## Acceptance Criteria

```gherkin
Feature: Transfer ID entropy

  Scenario: Random unsigned 32-bit ID
    Given a new transfer starts
    When a transfer ID is generated
    Then it is a random unsigned 32-bit integer in [1, 4294967295]
    And it is drawn from a cryptographically strong source

  Scenario: Restart yields a distinct ID
    Given a restart occurs
    When a new ID is generated
    Then it differs from the previous transfer's ID
```

## References

- PRD: _Integrity and Delivery_.
- System Use Cases: SI-1 (`SYS-SI1-001`).

## Analysis (2026-07-07 09:20)

**Approach:** arc42's building-block view assigns "triggers fresh unique
transfer IDs on restart" to the *State Coordinator* (`src/app/core/state/`),
which already holds `createAppState()` (US-006/US-008). Add a standalone,
pure `generateTransferId(previousId?: number): number` function to the same
file: draws an unsigned 32-bit integer from `crypto.getRandomValues`
(cryptographically strong, per the AC) and re-rolls on `0` (out of the
`[1, 4294967295]` range already validated by `header-frame.ts`'s `id` field)
and, when a `previousId` is supplied, re-rolls again on an exact collision so
a restart is guaranteed — not just overwhelmingly likely — to yield a
distinct ID (the second Gherkin scenario). Kept as a free function rather
than added to `AppState`'s interface: `AppState` doesn't currently track a
transfer ID at all, and the two concepts (mode/transfer-active state vs. ID
generation) are independent — the sender flow (a later, different-epic
ticket) will call this when starting a new transfer and hand the ID to the
header frame builder.

**Affected files/modules:** `src/app/core/state/index.ts` (implementation),
`src/app/core/state/index.test.ts` (new tests appended).

**TDD school:** Chicago (classic/state-based) for the "range" and
"determinism" properties (call the real function, assert on its output
range). London (mockist) only for the two edge-case tests that need to force
a specific draw sequence (re-roll on `0`, re-roll on collision with
`previousId`) — `vi.spyOn(crypto, "getRandomValues")` stubs successive draws
so the re-roll loop is deterministically exercised, following the existing
"stub the global directly" pattern already used for `navigator`/`crypto` in
`core/pwa`/`core/media`/`core/io`.

**Edge cases from the Gherkin / AC:**
- Value must be a random unsigned 32-bit integer in `[1, 4294967295]` — `0`
  is out of range and must never be returned.
- Drawn from a cryptographically strong source: `crypto.getRandomValues`,
  not `Math.random`.
- A restart must yield an ID distinct from the previous transfer's ID — an
  exact collision is astronomically unlikely with 32 bits of entropy, but
  the function explicitly guards it via re-roll rather than leaving it to
  chance, so the guarantee holds even in the one-in-four-billion case.

**Open questions:** none.

