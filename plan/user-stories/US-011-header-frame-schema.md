# US-011: Define the header frame schema

**Status:** in-review

**Labels:** `user-story`, `epic: protocol`, `priority: must`, `area: core`
**Epic:** EPIC-03
**Depends on:** US-004
**Blocks:** US-021, US-031, US-041

## Story

As the **receiver**, I want each header frame to carry complete transfer metadata,
so that I can initialize collection and verification without any back-channel.

## Context

Header frames must be self-describing and repeat throughout the stream. Field set
is normative; serialization is provisional and should favor compact binary
framing in QR byte mode.

## Acceptance Criteria

```gherkin
Feature: Header frame schema

  Scenario: Header carries required fields
    Given a transfer is prepared
    When a header frame is built
    Then it includes frame type "H", protocol version, transfer ID, payload type,
      payload size, file name and MIME when applicable, total source symbols,
      symbol size, expected SHA-256, sender settings (fps, ecc), and a checksum

  Scenario: Header validation
    Given a decoded header frame
    When it is validated
    Then out-of-range or missing required fields are rejected
```

- Field ranges follow SI-1 (e.g. transfer ID unsigned 32-bit, hash 64-char
  lowercase hex).
- Serialization choice documented as provisional.

## References

- System Use Cases: SI-1 (Header Frame Schema), `SYS-SI1-006`.
- PRD: _Frame Model_.

## Analysis (2026-07-07 09:00)

**Approach.** Add `src/app/core/protocol/header-frame.ts`: a `HeaderFrame`
interface matching SI-1's field table (`t`, `v`, `id`, `pt`, `sz`, `n?`, `m?`,
`sym`, `symSz`, `h`, `fps`, `ecc`, `c`), a `buildHeaderFrame(fields)` factory for
the sender side (trusted input, `c` seeded at `0` pending US-013's checksum
seal), and a `validateHeaderFrame(candidate: unknown)` guard for the receiver
side that structurally validates an untrusted decoded value and returns
`{ valid: true, frame }` or `{ valid: false, errors }`. Range/type rules come
straight from the SI-1 field table (transfer ID `[1, 2^32-1]`, payload size
`[1, 10485760]`, `sym` `[1, 65535]`, `symSz` `[16, 512]`, `h` a 64-char lowercase
hex string, `fps` `[1, 30]`, `ecc` one of `L/M/Q/H`, `n` required/`m` optional
when `pt === "file"`). The protocol version field (`v`) is validated here only
as a non-negative integer — the *exact-match* rule against the receiver's own
compiled version is US-015's job (kept out of this ticket's validator to avoid
duplicating a concern that belongs to a dependent, later ticket).

**Affected files.** New `src/app/core/protocol/header-frame.ts` and
`header-frame.test.ts`; `src/app/core/protocol/index.ts` barrel updated to
re-export the new module (replacing the EPIC-03 placeholder comment).

**TDD school.** Chicago (classic/detroit) — `buildHeaderFrame` and
`validateHeaderFrame` are pure functions over plain data with no collaborators
to mock; state-based assertions on the returned object are the natural fit.

**Edge cases from the Gherkin / SI-1 table.**
- Missing `n`/`m` when `pt === "text"` (both optional and expected absent).
- `n` required when `pt === "file"`; `m` optional even for files.
- Boundary values: `id` at `1` and `4294967295`; `sz` at `1` and `10485760`;
  `sym` at `1` and `65535`; `symSz` at `16` and `512`; `fps` at `1` and `30`.
- `h` wrong length, uppercase hex, or non-hex characters rejected.
- Unknown/invalid `ecc` value rejected.
- Non-object input (`null`, array, primitive) rejected without throwing.

**Open questions.** None — serialization/wire-format stays out of scope for this
ticket per SI-1 ("field set is normative, serialization is provisional") and is
picked up where the checksum needs concrete bytes (US-013).
