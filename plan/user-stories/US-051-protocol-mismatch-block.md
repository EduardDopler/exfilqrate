# US-051: Block receiving on protocol mismatch with guidance

**Status:** in-review

**Labels:** `user-story`, `epic: compatibility`, `priority: must`, `area: core`
**Epic:** EPIC-09
**Depends on:** US-015, US-050
**Blocks:** —

## Story

As a **receiver**, I want a protocol mismatch to block receiving with clear
guidance, so that I do not waste effort on an incompatible stream.

## Context

Protocol version mismatch must block receiving and explain both observed protocol
versions and how to recover. Sender and receiver app versions may differ as long
as protocol versions match exactly.

## Acceptance Criteria

```gherkin
Feature: Protocol mismatch

  Scenario: Mismatch blocks receiving
    Given a decoded header carries a protocol version different from the receiver's
    When it is validated
    Then receiving is blocked with result ERR_PROTO_MISMATCH
    And both observed protocol versions are shown
    And guidance says to update both devices and refresh offline caches
```

## References

- PRD: _App and Protocol Versioning_.
- Use Case: UC-10.
- System Use Cases: SI-1 (`SYS-SI1-004`), `ERR_PROTO_MISMATCH`.

## Analysis (2026-07-09 14:30)

**Existing gap found while reading the real receive path.**
`receiver/detection.ts`'s `decodeValidHeader` (US-031) already silently
drops a structurally valid, checksum-verified header whose protocol version
does not match the receiver's own (`isProtocolVersionCompatible` returns
`false` → `undefined`), and `collection.ts` (US-032, the module actually
wired into `receiver/ui/screen.ts`) falls through to `handleDataFrame`,
which also fails to decode it (wrong frame type) and drops it too. So
"receiving is blocked" for a version-mismatched header is *already true*
today — the fountain decoder never starts from it — but this is
indistinguishable from ordinary camera noise: no explanation, no observed
versions, no recovery guidance is ever shown, which fails `SYS-SI6-002`/
`UC-10 BR-002`/this ticket's own Gherkin.

**Approach.** Add a focused, additive fix rather than reshaping
`detection.ts`/`collection.ts`'s existing (well-tested) state machines:

- `detection.ts` gains an exported `decodeHeaderCandidate(bytes)` — a
  behavior-preserving refactor that factors the existing decode/validate
  chain out of `decodeValidHeader` into a discriminated result
  (`{kind:"valid", header} | {kind:"invalid"} | {kind:"protocol-mismatch",
  senderVersion, receiverVersion}`). `decodeValidHeader` becomes a thin
  wrapper (`kind === "valid" ? header : undefined`) so its own contract and
  every existing caller/test is unchanged.
- New `core/protocol/version.ts` exports: `ERR_PROTO_MISMATCH`,
  `formatProtocolMismatchMessage(sender, receiver)` (reproducing SI-6's
  exact wording: "Both devices need a matching protocol version (sender {a},
  receiver {b})."), and `PROTOCOL_MISMATCH_RECOVERY_HINT` ("Ensure both
  devices run the latest exfilqrate PWA. Refresh the page to update offline
  caches.", from `SYS-SI1-004`'s EARS recovery text) — kept beside
  `isProtocolVersionCompatible`/`PROTOCOL_VERSION` since this is a protocol
  concept, reusable by any future caller, not just the receiver UI.
- New `receiver/compatibility.ts` (`createProtocolCompatibility()`, same
  factory/getState/subscribe shape as every other controller in this
  codebase): starts `{status:"compatible"}`; the moment `feedFrame(bytes)`
  observes a `"protocol-mismatch"` outcome from `decodeHeaderCandidate`, it
  moves to `{status:"blocked", senderVersion, receiverVersion}` and stays
  there until a *compatible* header is fed (which flips it back, since a
  later, correct sender should not be masked by an earlier stray mismatch).
  This is a deliberately independent, additive observable — it does not
  read or mutate `detection.ts`/`collection.ts`'s own state, so none of
  their existing tests, discriminated unions, or the several UI panels that
  narrow on `state.status !== "waiting"` need to change.
- New `receiver/ui/compatibility-panel.ts` renders the blocked message
  (`ERR_PROTO_MISMATCH: <message> <recovery hint>`) as a `role="alert"`
  region, hidden while compatible. Wired into `receiver/ui/screen.ts`: the
  scan loop feeds every decoded barcode's bytes to
  `protocolCompatibility.feedFrame(bytes)` in addition to
  `collection.feedFrame(bytes)`, so it observes the exact same header bytes
  the collector does.

**TDD school.** Chicago (state-based, no mocks): build a real sealed/
serialized header frame with a mismatched `v` (same fixture pattern as
`detection.test.ts`) and assert the resulting `getState()` snapshot and
`subscribe` notifications.

**Edge cases from the Gherkin/spec.**
- A compatible header must not be reported as blocked (baseline).
- A mismatched header must report both the observed sender version and the
  receiver's own `PROTOCOL_VERSION`, plus the message and recovery hint.
- A mismatched header must not disturb an otherwise-successful, unrelated
  collection already in progress from a *different*, compatible sender —
  covered for free, since `compatibility.ts` is entirely independent of
  `collection.ts`'s own state.
- Garbage/non-header bytes must never throw (same "ignore noise safely"
  contract as `decodeValidHeader`).

**Open question.** UC-10's "sender selected a feature the receiver does not
support" (BR-004) and the Diagnostics area's own optional "link to the
compatibility explanation" (UC-11 extension 6a) are not required by this
ticket's own Gherkin (only `SYS-SI1-004`/`ERR_PROTO_MISMATCH` blocking is);
the feature-mismatch guidance scenario is addressed in US-052 (currently
N/A for v1 — noted there), and no Diagnostics cross-link is added since
neither ticket's Gherkin asks for it.
