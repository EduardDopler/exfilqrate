# EPIC-07: Integrity & Verification

**Status:** in-progress (blocked)

**Labels:** `epic`, `epic: integrity`, `priority: must`

## Summary

Guarantee that the receiver only exposes payloads that provably match what the
sender sent. Covers SHA-256 on both sides, delivery gating, the Verified
indicator with hash details, and transfer-ID entropy.

## Goal

Ensure no copy, save, or download action is offered until the reconstructed
payload hash matches the header hash exactly.

## Scope

- Sender computes SHA-256 over the full payload for the header.
- Receiver recomputes SHA-256 over reconstructed bytes and compares.
- Delivery actions gated strictly on hash match; mismatch reports failure.
- Verified indicator with reveal-and-copy full hash.
- Random, high-entropy transfer IDs.

## Out of Scope

- Encryption (explicitly excluded from v1).

## Dependencies

- Depends on: EPIC-03 (header carries hash), EPIC-04 (reconstructed bytes).
- Blocks: EPIC-05, EPIC-06 (delivery).

## Child User Stories

- US-041 Compute the sender payload SHA-256
- US-042 Verify the reconstructed payload hash
- US-043 Show a Verified indicator with hash details
- US-044 Generate random high-entropy transfer IDs

## References

- PRD: _Integrity and Delivery_, _Security, Privacy, and Safety Requirements_.
- arc42: `04_solution_strategy.adoc` (Integrity Criterion),
  `05_building_block_view.adoc` (Ingestion & Security).

## Progress (2026-07-07)

US-041 (Sender SHA-256) and US-044 (Transfer ID entropy) are `done` (review
approved), committed on `epic/07-integrity-and-verification`. The remaining
children are blocked outside this epic:

- US-042 (Receiver verification) depends on `US-031` (Transfer detection,
  EPIC-06), which is still `todo` and itself blocked on EPIC-05's broadcast
  work — a genuine cross-epic block, not the same-branch `in-review`
  eligibility nuance (US-031 lives on a different epic's branch, not this
  one).
- US-043 (Verified indicator) depends on US-042, so it is blocked
  transitively.

No further EPIC-07 ticket is eligible this run. Once EPIC-06's `US-031`
lands, resume this branch and do US-042 next, then US-043.

