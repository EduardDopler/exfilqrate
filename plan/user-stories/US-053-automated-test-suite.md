# US-053: Build the automated transfer-pipeline test suite

**Status:** in-progress

**Labels:** `user-story`, `epic: testing`, `priority: must`, `type: test`
**Epic:** EPIC-10
**Depends on:** US-017, US-025, US-042, US-047
**Blocks:** —

## Story

As a **maintainer**, I want automated tests over the transfer pipeline, so that
regressions are caught before release.

## Context

v1 requires automated transfer-pipeline tests (Vitest for logic, Playwright for
DOM/optical where needed).

## Acceptance Criteria

```gherkin
Feature: Automated pipeline tests

  Scenario: Required coverage present
    Given the test suite
    When it runs
    Then it covers text transfer, file transfer, binary progress-grid behavior,
      SHA-256 verification success, hash mismatch failure, protocol version
      mismatch, missing/duplicate/out-of-order symbols, restart with a new
      transfer ID, New Transfer reset, reload/PWA state reset, and calibration
      storage with protocol-version expiry
    And all tests pass in CI
```

- Deterministic codec tests use fixed seeds.

## References

- PRD: _Testing and Release Gates_ (Automated Tests).

## Analysis (2026-07-09)

**Approach**: this ticket lands after nearly every feature ticket in the
project, and each of those tickets already added Vitest/Playwright coverage
for its own slice of the pipeline as it was built (see repo history). So the
real work here is an audit against the Gherkin's coverage list, followed by
closing whatever gap the audit turns up — not building a new test harness
from scratch.

**Audit against the acceptance criterion, one bullet at a time:**

| Coverage area | Where it already lives |
|---|---|
| Text transfer (header → data frames → reconstruction) | `receiver/collection.test.ts` ("reconstructs the full payload...") |
| File transfer (header → data frames → reconstruction) | **Gap — not covered.** Every existing full round-trip fixture (`collection.test.ts`, `verification.test.ts`) happens to use `pt: "text"`; no fixture exercised `pt: "file"`, `n`/`m` header metadata, or genuinely binary (non-UTF-8) bytes through the same pipeline. |
| Binary progress-grid behavior | `receiver/ui/progress-grid.test.ts` (`computeGridCells`), `e2e/receiver-progress-grid.spec.ts` |
| SHA-256 verification success | `receiver/verification.test.ts` ("moves to verifying ... then to verified on a hash match") |
| Hash mismatch failure | `receiver/verification.test.ts` ("reports failed on a hash mismatch") |
| Protocol version mismatch | `receiver/compatibility.test.ts`, `core/protocol/version.test.ts`, `e2e/receiver-protocol-mismatch.spec.ts` |
| Missing/duplicate/out-of-order symbols | `core/codec/erasure/index.test.ts` ("tolerates missing, duplicate, and out-of-order symbols") — the fountain decoder is the layer that actually has to tolerate this; `collection.ts` delegates straight to it |
| Restart with a new transfer ID | `core/state/index.test.ts` (`generateTransferId`), `sender/review.test.ts` ("guarantees a different transfer ID from a given previous one on restart"), `e2e/sender-abort-restart.spec.ts` |
| New Transfer reset | `e2e/new-transfer.spec.ts`, `core/state/index.test.ts` (`createAppState reset`) |
| Reload/PWA state reset | `e2e/reset-on-reload.spec.ts`, `e2e/pwa-update.spec.ts`, `core/pwa/index.test.ts` |
| Calibration storage with protocol-version expiry | `core/storage/index.test.ts` ("treats a protocol version mismatch as expired and deletes the key") |

**Gap closed**: added `src/app/receiver/pipeline.test.ts`, a genuine
integration test (not a fixture-editing tweak to an existing unit test file,
since it spans `collection.ts` + `verification.ts` + `delivery.ts`) that
drives one real header-to-verified round trip for a text payload (existing
behavior, kept as a baseline) and one for a file payload: `pt: "file"`,
`n`/`m` metadata, and a 600-byte binary buffer deliberately containing bytes
that are not valid UTF-8 (0x00, 0xff, lone continuation bytes) — proving the
pipeline never assumes text. Both round trips run through real `encode()`
(the actual fountain codec, no seeded/mocked symbols), real `hashPayload`
(real WebCrypto SHA-256), and end at `suggestedFileName` for the file case,
matching the AC's "file transfer" bullet end-to-end.

**TDD school**: Chicago (classical) — this is an audit-and-gap-fill ticket
over already-implemented, already-`done` modules; there is no new production
behavior to drive out with a mock-heavy London-style test. The new test
exercises the real collaborators exactly as `verification.test.ts` already
does (its own established convention), asserting on final state rather than
interaction.

**"All tests pass in CI"**: this repository is local Git only (per AGENTS.md
— no GitHub/GitLab, never push to a remote), so there is no hosted CI
service to point at. Read literally, "CI" here means "the project's
documented automated gates run clean" — `pnpm test` (Vitest), `pnpm test:e2e`
(Playwright), and `pnpm lint` (`tsc --noEmit`) all passing locally is the
project's actual release gate (see every prior epic's wrap-up in repo
memory). No CI workflow file was added; doing so would be scope creep beyond
what any ticket or AGENTS.md convention calls for.

**Edge cases from the Gherkin**: the file-transfer fixture deliberately picks
bytes that fail UTF-8 decoding, so the test would fail loudly if any part of
the pipeline (fountain codec, frame serialization, hashing) ever silently
assumed text — closing exactly the kind of gap the acceptance criterion is
guarding against.

**Open questions**: none — every AC bullet now has direct, traceable
coverage.

