# US-041: Compute the sender payload SHA-256

**Status:** in-review

**Labels:** `user-story`, `epic: integrity`, `priority: must`, `area: core`
**Epic:** EPIC-07
**Depends on:** US-019, US-020
**Blocks:** US-011, US-021

## Story

As a **sender**, I want the full payload hashed with SHA-256 before sending, so
that the receiver can prove it reconstructed exactly what I sent.

## Context

The sender computes SHA-256 over the full payload bytes and places it in the
header, using the browser-native `SubtleCrypto`.

## Acceptance Criteria

```gherkin
Feature: Sender hashing

  Scenario: Hash computed over full payload
    Given a text or file payload in memory
    When it is prepared for sending
    Then a SHA-256 is computed over the full payload bytes
    And it is carried in the (repeated) header frame as 64-char lowercase hex
```

## References

- PRD: _Integrity and Delivery_.
- arc42: `05_building_block_view.adoc` (Ingestion & Security).

## Analysis (2026-07-07 09:00)

**Approach:** arc42's building-block view (`05_building_block_view.adoc`)
already assigns SHA-256 hashing to the *Ingestion & Security* component at
`src/app/core/io/`, which currently only holds a placeholder. The header
frame schema (`US-011`, done) already has an `h` field validated as a
64-character lowercase hex string, so no protocol changes are needed here —
this ticket only adds the reusable hashing function that a later sender-flow
ticket (`US-021` Payload review, a different epic, still blocked on other
deps) will call when it assembles the header. Add
`hashPayload(bytes: Uint8Array): Promise<string>` to `core/io/`, using the
browser-native `SubtleCrypto` (`crypto.subtle.digest("SHA-256", bytes)`) per
SI-1's processing step 3 and the arc42 component note ("hashes full payloads
with the browser-native `SubtleCrypto` library"). Output is lower-cased hex,
matching the header field's `SHA256_HEX` validation regex already in
`header-frame.ts`.

**Affected files/modules:** `src/app/core/io/index.ts` (implementation),
`src/app/core/io/index.test.ts` (new).

**TDD school:** Chicago (classic/state-based). `hashPayload` is a pure
function over input bytes with no collaborators to mock — asserting on its
return value (a known SHA-256 digest for a fixed input, e.g. the empty
string's well-known hash `e3b0c...`) is simpler and more valuable than
mocking `crypto.subtle`. Follows the same "reference the global directly, no
injected param" pattern already used for `navigator` in `core/pwa` and
`core/media` (per repo memory).

**Edge cases from the Gherkin / AC:**
- Hash is computed over the *full* payload bytes (works identically for text
  UTF-8 bytes and file `ArrayBuffer`/`Uint8Array` bytes — both already
  normalized to `Uint8Array` by `US-019`/`US-020`'s `Payload` union).
- Output format: exactly 64 lowercase hex characters (no uppercase, no `0x`
  prefix) — verified against the `SHA256_HEX` regex from `header-frame.ts`.
- Empty input: SI-1 says empty payloads are rejected before start
  (`UC-01 BR-001`), so `hashPayload` itself does not need to reject empty
  input — that's `createTextPayload`/`createFilePayload`'s job (already
  done). Still verified against the well-known empty-string SHA-256 for a
  clean, standard test vector.
- Determinism: hashing the same bytes twice yields the same digest (needed
  so the receiver's independent recomputation, US-042, can match).

**Open questions:** none — scope is narrow and the header field already
exists.

