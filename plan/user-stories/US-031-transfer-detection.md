# US-031: Detect a transfer and display its header

**Status:** in-review

**Labels:** `user-story`, `epic: receiver`, `priority: must`, `area: core`
**Epic:** EPIC-06
**Depends on:** US-030, US-002, US-011, US-024
**Blocks:** US-033, US-042

## Story

As a **receiver**, I want collection to begin automatically and show the transfer
metadata as soon as a header is readable, so that I do not need an explicit accept
step.

## Context

The receiver begins collecting automatically when it decodes compatible frames,
requires no accept step after the header, and shows metadata as soon as a header
is readable.

## Acceptance Criteria

```gherkin
Feature: Transfer detection

  Scenario: Auto-start on compatible frames
    Given the camera is aimed at a compatible stream
    When compatible transfer frames are decoded
    Then collection begins automatically without an accept step

  Scenario: Metadata shown from the header
    Given a readable header frame
    When it is decoded
    Then transfer ID, payload type, size, file name (if any), total symbols,
      and expected SHA-256 are displayed
```

## References

- PRD: _Receiver Transfer Detection_.
- Use Cases: UC-04, UC-05.
- System Use Cases: SI-1.

## Analysis (2026-07-08 09:35)

**Approach:** `qr-scanner` (US-002) decodes the live `<video>` feed to a
string; that string, once reversed from the QR optical transport encoding
(see the two prerequisite fixes below), is byte-decoded via a new
`decodeFrame` (mirrors `serializeHeaderFrame`/`serializeDataFrame`), then
run through the existing checksum (US-013) and structural-validation
(US-011) guards, then the protocol-version check (US-015). A pure
`createTransferDetection()` controller (same factory/getState/subscribe
shape as `sender/review.ts`, `sender/settings.ts`) owns the resulting
`"waiting" | "detected"` state; `ui/detection-panel.ts` renders it (no
accept step — the state itself flips to `"detected"` the instant a valid
header decodes) and `ui/screen.ts` wires a `QrScanner`-powered scan loop
into the receiver screen next to the existing camera-access flow (US-030).

**Two prerequisite fixes, found while building this decode path (both
genuine gaps in already-`done`, reviewed work, not new scope creep):**

1. **Checksum never actually reached the wire (US-013 bug).**
   `serializeHeaderFrame`/`serializeDataFrame` always wrote the checksum
   field as a hard-coded `0`, regardless of the frame's real `c` value —
   correct only for the *checksum computation* step (SI-1: "computed ...
   with `c` set to 0"), but wrong for the actual transmitted bytes, which
   must carry the real value for "the receiver recomputes and compares" to
   mean anything. No test caught this because no deserializer existed yet
   to round-trip through. Fixed by writing the real `c` on the wire and
   having `checksum.ts`'s `computeChecksum` zero its own copy before
   hashing.
2. **`qr-scanner`'s public API cannot deliver raw binary frame bytes.**
   Traced `qr-scanner`'s worker (`src/worker.ts`) to its bundled
   `jsqr-es6` decoder: the decoder computes raw bytes internally
   (`decoded.bytes`) but the worker only ever posts back `result.data`
   — a string produced by `decodeURIComponent` over the byte-mode payload
   (an implicit UTF-8 assumption), discarding the raw bytes entirely. The
   same is true of the browser's native `BarcodeDetector` (`rawValue` is
   spec-defined as a string). Arbitrary binary protocol frame bytes
   (CRC-32 checksums, fountain-coded data) are overwhelmingly unlikely to
   form valid UTF-8, so `decodeURIComponent` throws and the recovered text
   for that whole frame comes back empty — meaning, unfixed, essentially
   no data frame and few header frames could ever be recovered by a real
   receiver. This is a hard library/platform constraint (confirmed by
   reading `qr-scanner`'s and `jsQR`'s actual source), not a tuning issue.
   Fixed by adding a Base64 transport-encoding step at the *optical*
   layer only (`renderQrFrame`/`decodeQrFrame` in `core/codec/qr`),
   leaving the logical frame schema and its compact binary serialization
   (US-013/US-024) untouched. `maxOpticalPayloadCapacity` reports the
   smaller real capacity once this ~33% Base64 expansion is accounted for;
   `sender/broadcast.ts`'s `effectiveSymbolSize` and
   `sender/settings.ts`'s `canCarryHeader` now use it instead of the raw
   `maxByteCapacity`. Getting the exact formula right mattered: Base64
   rounds its output *up* to the next multiple of 4 characters, so the
   correct largest fitting byte count is `3 * floor(rawCapacity / 4)`, not
   `floor(rawCapacity / 4 * 3)` (the latter can overstate capacity by up to
   2 bytes and silently overflow — caught by a real e2e failure where the
   Balanced preset's broadcast stopped changing frames, i.e. every data
   frame failed to encode again, the exact bug class from US-024's own
   carry-forward notes).

**TDD school:** Chicago (classical) throughout — `deserializeHeaderFrame`/
`deserializeDataFrame`/`decodeFrame` and `createTransferDetection` are pure
data transformations with no real collaborators to mock; tests build a
real sealed frame, serialize it, feed the bytes through, and assert on the
real resulting state. `bytesToBase64`/`base64ToBytes` are pure and
Vitest-unit-tested directly (unlike the rest of `core/codec/qr`, which
needs a DOM `<canvas>`/`document` and is Playwright-only per convention).

**Edge cases from the Gherkin and beyond:**
- Auto-start, no accept step: `createTransferDetection` flips straight to
  `"detected"` the instant a valid header decodes; the UI has no
  accept/confirm control anywhere.
- All six metadata fields (transfer ID, payload type, size, file name,
  total symbols, expected SHA-256) render from the header frame.
- A corrupted frame (bad checksum) is silently ignored — no state change,
  no thrown error, per SI-1 SYS-SI1-003 (already covered by US-013's
  `processFrame`; this ticket's tests confirm the receiver path honors it
  end-to-end).
- A protocol-version-incompatible header is ignored (exact policy owned by
  `isProtocolVersionCompatible`, US-015); this ticket does not implement
  the `ERR_PROTO_MISMATCH` *user-facing* block (that's UC-10/EPIC-09's
  US-051), it simply never detects an incompatible transfer.
- A decoded data frame, or unrelated/garbage bytes from a barcode that
  isn't one of our frames at all, is ignored without throwing.
- Once a transfer is detected, a header for a *different* transfer id is
  ignored rather than silently replacing the shown metadata — full
  competing-transfer arbitration (accept/switch prompt) is US-037's scope,
  not this ticket's; this is just "don't clobber."

**What this ticket deliberately does not cover:** actually feeding a real
camera-captured image of our own rendered QR stream through Playwright.
Chromium's fake-camera device (`--use-fake-device-for-media-stream`) has no
supported way to project a page's own rendered frames as its video source;
doing this for real needs a pre-recorded video fixture, which is EPIC-10's
own explicit scope (US-054, "Recorded video fixtures"), not EPIC-06's. The
e2e coverage here (`e2e/receiver-transfer-detection.spec.ts`) instead
verifies the DOM/UI scaffolding: the detection region appears once camera
access is granted, starts in the "not detected" state, and shows no
metadata until an actual detection occurs — matching the granularity
already established by US-030's own e2e tests. The full optical
encode-camera-decode round trip is instead covered by the new Vitest
suites (`core/protocol/serialize.test.ts`'s round-trip tests,
`core/codec/qr/index.test.ts`'s Base64 round-trip tests, and
`receiver/detection.test.ts`, which feeds real serialized-and-sealed frame
bytes end-to-end through decode → checksum → validate → version-check).

**Open questions:** None blocking. `sender/broadcast-view.ts`'s QR
rendering and `receiver/ui/screen.ts`'s scan loop now both go through the
Base64 transport step transparently, so no other sender/receiver code
needed to change beyond the two capacity call sites noted above.

