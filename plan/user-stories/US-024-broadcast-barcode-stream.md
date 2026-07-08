# US-024: Broadcast the barcode stream

**Status:** in-review

**Labels:** `user-story`, `epic: sender`, `priority: must`, `area: ui`
**Epic:** EPIC-05
**Depends on:** US-016, US-021, US-022, US-002
**Blocks:** US-031

## Story

As a **sender**, I want to start flashing QR frames and keep streaming until I
stop, so that a receiver can collect enough symbols at its own pace.

## Context

The sender begins displaying barcode frames on start and continues streaming
until the user stops or aborts, never assuming the receiver is finished.

## Acceptance Criteria

```gherkin
Feature: Barcode broadcast

  Scenario: Start streaming
    Given a reviewed payload and chosen settings
    When I press Start Transfer
    Then a random 32-bit transfer ID is generated
    And QR frames (interleaved headers and data) begin rendering immediately

  Scenario: Continuous streaming
    Given a transfer is streaming
    When time passes
    Then frames keep rendering until I stop or abort
    And the sender never assumes the receiver has finished

  Scenario: Render timing
    Given the configured frame rate
    When frames render
    Then each frame renders within a display refresh budget
```

## References

- PRD: _Sender Transmission Behavior_.
- System Use Cases: SI-1 (`SYS-SI1-001`).
- Use Case: UC-01.

## Carry-forward notes (from EPIC-03/04 implementation)

This ticket owns wiring the fountain codec (`EncodedSymbol`, US-016) into the
data frame (`DataFrame`, US-012) and serializing it for QR. Two gaps were
deliberately deferred here:

- **Symbol identifier is an index *set*, not a scalar.** `luby-transform`
  identifies each symbol by an explicit `indices: number[]` (degree 1..K), not
  a single seed/index. US-012 shipped a placeholder `DataFrame.s: number`; this
  ticket must replace it with the source-index set now normative in SI-1
  (`ix`). Capture `symbol.indices` *before* feeding the decoder (the library
  mutates it in place) if any sender-side bookkeeping needs the original set.
- **Serialization is still provisional (US-013).** `serialize.ts` is a
  stand-in. Fix the real binary framing here against measured QR byte-mode
  capacity (ADR 5 preset table). The codec's native `blockToBinary` repeats
  `k`/`bytes`/`checksum` that are redundant with the header's `sym`/`sz` and
  the per-frame `c` — drop them to save scarce QR capacity. Per-frame overhead
  is variable and degree-dependent (4 B per index), which stresses the tightest
  presets (Reliable, 220 B) — verify high-degree repair symbols still fit.

## Analysis (2026-07-08 07:45)

**Approach:** Split the work the same way the codebase already separates
logic from presentation: `sender/broadcast.ts` (`createFrameStream`) owns
*what* frame comes next — it wires the fountain codec (US-016) into data
frames, seals a real checksum (US-013), and repeats the header every
`headerRepeatInterval` data frames using US-014's exact semantics, all as a
plain, non-DOM generator that never terminates. `core/codec/qr/index.ts`
(`renderQrFrame`) wraps `qrcode` (US-002) to turn a serialized frame's exact
bytes into a QR PNG data URL, using an explicit `{mode: "byte", data}`
segment so the library never reinterprets binary frame bytes as UTF-8 text.
`sender/ui/broadcast-view.ts` is the only DOM/timer-owning piece: a
`setInterval` paced to the selected frame rate pulls the next frame, renders
it, and swaps the `<img>` inside `requestAnimationFrame` so the DOM mutation
lands on a safe repaint boundary. `sender/ui/screen.ts` starts the broadcast
from the same "Start transfer" control that already shows the review
(US-021), once the review's SHA-256 resolves, and toggles it to "Stop
transfer" while streaming.

**Affected files:** `src/app/core/protocol/data-frame.ts` (`s: number` →
`ix: readonly number[]`, the SI-1-normative index set) and its validation;
`src/app/core/protocol/serialize.ts` (tightened data-frame wire layout, see
below); `src/app/core/codec/qr/index.ts` (new); `src/app/sender/broadcast.ts`
+ test (new); `src/app/sender/ui/broadcast-view.ts` (new); `src/app/sender/ui/screen.ts`
(wires review → broadcast); `src/app/sender/index.ts` (barrel); new
`e2e/sender-broadcast.spec.ts`; test updates in `data-frame.test.ts`,
`serialize.test.ts`, `checksum.test.ts`, `version.test.ts` for the `ix` rename.
Added the `qrcode` + `@types/qrcode` dependency (US-002's decision).

**TDD school:** Chicago for `broadcast.ts` (real fountain codec, real
checksum sealing, asserting on the actual yielded frame shapes and an
integration-style test against the real `qrcode` library's capacity check —
see the capacity finding below). The QR and broadcast-view DOM/timer/canvas
code has no Vitest unit tests, matching the established `core/media`/`core/pwa`
convention ("Vitest logic-only, Playwright for DOM+browser-API behavior");
it is instead covered by `e2e/sender-broadcast.spec.ts`.

**Important finding — every preset's `chunkSize` left almost no room for the
data frame envelope.** Implementing the naive layout from the carry-forward
notes (uint32 `v`, uint32-per-index `ix`, an explicit `d`-length prefix) made
*every* data frame for *every* preset exceed that preset's real QR byte-mode
capacity (measured directly against the `qrcode` library, not estimated) —
not just high-degree repair symbols as the carry-forward note anticipated,
but even the simplest possible degree-1 symbol. Each preset's
`(QR capacity at its version/ECC) − chunkSize` is exactly **16 bytes**
(Reliable 220−204, Balanced 715−699, Fast 1732−1716, Maximum 2953−2937),
which is too tight for even a trimmed-down naive layout (17 bytes). Fixed by:
packing the frame type and protocol version into one byte (type in the top
bit, `v` in the low 7 bits — a provisional 0-127 ceiling on the wire only,
documented in `serialize.ts`); encoding each `ix` entry as a uint16 (`sym`,
the header's total-source-symbol count, is itself documented as `[1,
65535]`, so no index needs more than 16 bits); and dropping the `d`-length
prefix entirely, since `d` is always the frame's last field and is always
exactly the active header's `symSz` bytes (the erasure codec never
compresses). That lands exactly on each preset's 16-byte margin for a
degree-1 symbol — confirmed against the real `qrcode` library, and pinned by
a regression test (`broadcast.test.ts`'s "serialized data frames against
real preset QR capacity" describe block, one case per preset). Degree-2+
repair symbols still risk not fitting the tightest presets (2 extra bytes per
combined index beyond the first) — that residual risk is exactly what the
carry-forward note flagged, and it is handled by design: `broadcast-view.ts`
catches a QR-encode failure and simply skips that one frame, moving to the
next tick, since the fountain codec supplies an endless symbol stream and
losing one repair symbol never blocks reconstruction.

**Edge cases from the Gherkin:** "Start streaming" — the transfer ID is
reused from the review (US-021/US-044), not redrawn, so the ID the sender saw
in the review is the one that actually streams; frames begin as soon as the
review's SHA-256 resolves (near-instant in practice), satisfying
"immediately" without transmitting before the header's `h` field is known.
"Continuous streaming" — `createFrameStream` is a true generator with no
terminating condition; `broadcast-view.ts` only stops on an explicit `stop()`
call (wired to the sender pressing the toggled "Stop transfer" control), so
the sender never assumes the receiver is finished, matching PRD/UC-01.
"Render timing" — the loop is paced by `setInterval(1000 / fps)`, with the
actual `<img>` swap deferred into `requestAnimationFrame` so it lands on a
safe repaint boundary rather than a `setInterval` callback's arbitrary timing.

**Open questions:** The preset `chunkSize` values (US-003) are explicitly
provisional; once real calibration (EPIC-08) revisits them, the 16-byte
margin this ticket now exactly fits should be re-verified. The wire format's
7-bit protocol version ceiling is a deliberate provisional trade-off,
acceptable while `PROTOCOL_VERSION` is `1`, but worth revisiting if the
version ever needs to exceed 127.
