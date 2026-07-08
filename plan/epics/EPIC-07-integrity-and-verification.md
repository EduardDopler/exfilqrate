# EPIC-07: Integrity & Verification

**Status:** in-review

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

## Progress (2026-07-08)

All four child stories are complete: US-041 (Sender SHA-256) and US-044
(Transfer ID entropy) landed 2026-07-07; US-042 (Receiver verification) and
US-043 (Verified indicator) landed this run, once EPIC-06's US-031 (Transfer
detection) unblocked them. `createTransferVerification()`
(`src/app/receiver/verification.ts`) watches transfer collection and, once
reconstruction completes, recomputes the SHA-256 over the reconstructed
bytes and compares it to the header hash, reporting `VERIFIED` or
`ERR_HASH_MISMATCH`. `verification-panel.ts` shows "Verified" (not the hash)
with a `<details>` disclosure revealing the full hash and a copy button.

Every ticket is `in-review`, pending explicit review approval before being
marked `done` and the epic itself closed out.

