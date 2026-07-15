# US-003: Define provisional preset parameter mappings

**Status:** done

**Labels:** `user-story`, `epic: discovery`, `priority: must`, `type: spike`
**Epic:** EPIC-01
**Depends on:** US-001, US-002
**Blocks:** US-022

## Story

As the **project team**, I want concrete QR capacities, frame rates, and ECC
mappings for the Reliable, Balanced, Fast, and Aggressive presets, so that the
sender settings UI can be built on real values instead of placeholders.

## Context

The PRD defines preset intent only. Exact QR capacities, frame rates, and ECC
mappings must be set after QR-library selection and calibration testing, then
documented before the preset UI is implemented.

## Acceptance Criteria

```gherkin
Feature: Preset parameter mapping

  Scenario: Each preset maps to concrete parameters
    Given the QR encoder capacities and codec symbol sizes are known
    When the four presets are defined
    Then Reliable, Balanced, Fast, and Aggressive each map to a QR version/density,
      an ECC level, a frame rate, a header interval, and a symbol/chunk size
    And each mapping records the conditions it targets
```

- Values are marked provisional and traceable to test evidence.
- Frame size stays within the QR byte-mode capacity for the chosen version/ECC.
- Outcome feeds the decision record (US-004) and unblocks US-022.

## References

- PRD: _Sender Settings_, _Required Technical Discovery_.
- System Use Cases: SI-1 (provisional values).

## Analysis (2026-07-07 11:15)

**Approach:** This is a spike/decision ticket (EPIC-01). The deliverable is a
documented, provisional parameter table, not production code. US-001 fixed the
fountain codec (`luby-transform`) and US-002 fixed the QR codec (`qrcode`
encoder, `qr-scanner` decoder) and captured the `qrcode` byte-mode capacity
ceiling at version 40. This ticket picks a concrete QR version, ECC level,
frame rate, header interval, and source-symbol (chunk) size for each of the
four PRD presets (Reliable, Balanced, Fast, Aggressive), each targeting a
different operating condition, per the _Sender Settings_ and _Required
Technical Discovery_ sections of the PRD.

No QR version/ECC byte-mode figures below come from the `qrcode` library's own
docs beyond what US-002 already captured for version 40. The full per-version,
per-ECC byte-mode capacity table used to pick the other versions is the
standard QR Model 2 capacity table (ISO/IEC 18004), cross-checked against the
published reference table at thonky.com/qr-code-tutorial/character-capacities.
These are the same byte-mode capacities `qrcode` (via its bundled `dijkstra`
version-selection table) and `qr-scanner`'s decoder implement, since both
libraries follow the QR standard rather than defining their own capacities.

**Design reasoning:**

- **QR version and ECC level trade off against each other.** A lower version
  has fewer, physically larger modules per frame — easier for a camera to
  resolve at a distance, at an angle, or with motion blur — but carries less
  data. A higher ECC level survives more symbol damage (glare, focus hunting,
  partial occlusion) at the cost of usable bytes. Reliable spends its budget
  on a smaller version and the highest ECC; Maximum spends its budget on the
  largest version and the lowest ECC.
- **Frame rate trades off against decode time and motion blur.** Slower
  frame rates give the receiver's decode loop (US-002's `qr-scanner`) more
  wall-clock time per frame and reduce motion-blur risk from handheld
  cameras, at the cost of throughput. Faster frame rates assume a modern
  camera, steadier framing, and good lighting.
- **Header repeat interval** (how often a header frame, US-011/US-014, is
  interleaved among data frames) trades resync speed against overhead.
  Reliable repeats the header often so a receiver that missed the first few
  header frames (or joined late, US-032) resyncs quickly; Maximum repeats it
  less often since it assumes low frame loss and favors payload throughput.
- **Coding overhead / redundancy target** is the fraction of extra repair
  symbols (`luby-transform`'s `encoder.fountain()` phase, US-001/US-016)
  produced beyond the source symbols. Difficult conditions need a larger
  repair budget to recover from more missed/corrupted frames without a full
  restart; good conditions need less.
- **Source-symbol / chunk size** is the fountain-coding source-symbol size in
  bytes, sized to fit one QR byte-mode frame at the chosen version/ECC. Each
  frame's protocol overhead (frame type, transfer ID, block index/indices,
  per-frame checksum — US-011/US-012/US-013) is not finalized yet, so a fixed
  16-byte placeholder reserve is subtracted from the raw QR byte-mode
  capacity for every preset. This reserve is provisional and must be revisited
  once US-011–US-013 fix the actual header/data frame binary layout; if the
  real overhead differs, the chunk sizes below shrink or grow accordingly but
  the chosen QR version/ECC pairs do not need to change.

**Provisional preset mapping:**

> **Superseded (2026-07-15).** The provisional spike values below — including
> the old *Maximum* preset (renamed *Aggressive*) — were retuned against
> real-device measurement on the reference hardware. The spike values assumed
> best-case optics and misread badly above ~5 fps / ECC M / QR version 20 on
> the reference device. The current authoritative table (Reliable v14/H,
> Balanced v17/Q, Fast v20/M, Aggressive v22/M) lives in ADR 5
> (`arc42/09_architecture_decisions.adoc`, 2026-07-15 finding) and the sender
> settings module. The historical spike table below is kept for provenance.

NOTE: The chunk sizes below were revised for `US-031` against *optical*
capacity — the raw QR byte-mode capacity reduced by the ~33% Base64 transport
encoding the receiver's camera-scanning library requires (see
`system-use-cases.adoc`, the note after the Data Frame Schema), then minus the
13-byte frame envelope. The earlier draft sized them against raw
capacity, which overstated real per-frame throughput by ~25%. Optical capacity
is `floor(rawCapacity / 4) * 3`.

> **Updated by US-058.** The per-frame envelope was originally 16 bytes and
> included a 3-byte source-symbol index (`ix`). US-058 removed `ix` from the
> wire (indices are derived from `seq`), shrinking the envelope to 13 bytes and
> raising every chunk size by 3 bytes.

| Preset | QR version | ECC level | Raw byte capacity | Optical capacity (after Base64) | Chunk size (optical − 13 B envelope) | Frame rate | Header interval | Redundancy target |
|---|---|---|---|---|---|---|---|---|
| Reliable | 15 | H (~30%) | 220 B | 165 B | 152 B | 2 fps | every 5 data frames | ~50% repair symbols |
| Balanced | 25 | Q (~25%) | 715 B | 534 B | 521 B | 5 fps | every 10 data frames | ~25% repair symbols |
| Fast | 30 | L (~7%) | 1,732 B | 1,299 B | 1,286 B | 10 fps | every 20 data frames | ~15% repair symbols |
| Maximum | 40 | L (~7%) | 2,953 B | 2,214 B | 2,201 B | 15 fps | every 30 data frames | ~10% repair symbols |

Whether the ~33% Base64 cost is worth keeping (it buys the native
`BarcodeDetector` fast decode path; the alternative is raw-byte decoding that
gives up that path) is a measured, calibration-time question tracked by
`US-056`.

**Target conditions each preset assumes:**

- **Reliable** — conservative, per the PRD. Assumes dim or uneven lighting,
  an older or lower-resolution camera, handheld shake, and/or a longer or
  steeper sender-to-camera distance/angle. Prioritizes decode success over
  throughput: the smallest version keeps modules large, the highest ECC
  tolerates smudged or partially occluded frames, the slow frame rate gives
  the decode loop time, and the frequent header repeat lets a receiver join
  or resync quickly even with heavy frame loss.
- **Balanced** — the PRD's default recommendation for unknown conditions.
  Assumes typical indoor lighting, a mid-range phone camera, and
  reasonably steady handheld framing. A mid-sized version and ECC level split
  the difference between density and resilience.
- **Fast** — favors throughput under good lighting and camera conditions, per
  the PRD. Assumes bright, even lighting, a modern autofocus camera, and
  stable framing (propped device or steady hands). Spends more of the frame
  budget on data (larger version, lower ECC) and pushes the frame rate higher.
- **Maximum** — the highest supported QR settings, explicitly marked as
  demanding, per the PRD. Assumes best-case conditions: bright, even
  lighting, a modern high-resolution camera, and a fixed or tripod-mounted
  setup at close, stable range. Version 40 is the highest version `qrcode`
  and `qr-scanner` both support; the low ECC and high frame rate leave the
  least margin for error, so any condition shortfall (motion, glare, low
  light) is expected to visibly increase frame loss rather than fail
  silently — the receiver's decode-rate measurement (calibration, US-046)
  is expected to surface this directly.

**Byte-mode capacity source table (QR Model 2, ISO/IEC 18004, byte mode,
versions used above):**

| Version | L | M | Q | H |
|---|---|---|---|---|
| 15 | 520 | 412 | 292 | 220 |
| 25 | 1,273 | 997 | 715 | 535 |
| 30 | 1,732 | 1,370 | 982 | 742 |
| 40 | 2,953 | 2,331 | 1,663 | 1,273 |

**Provisional status and calibration path:** Per the acceptance criteria,
every value above is provisional, not final. The PRD's _Calibration Scope_
requires calibration (US-045–US-048) to sweep presets, frame rates, and ECC
levels, and to measure actual decode rate and goodput on real camera/browser
combinations. This ticket's mapping gives the sender settings UI (US-022) real
starting values instead of placeholders; calibration is the traceable test
evidence that validates or adjusts them post-v1-discovery. No on-device
measurement has been taken as part of this ticket — that is out of scope for
EPIC-01 and belongs to EPIC-08 (Calibration).

**Rejected alternative approach:** Deriving presets purely from a single
density/ECC dial (e.g., "low/medium/high" mapped to arbitrary version numbers
without considering frame rate or header interval together) was rejected —
the PRD explicitly requires each preset to map to a QR version/density, ECC
level, frame rate, header interval, *and* chunk size as one coherent tuple, so
those parameters were chosen together per target condition rather than
independently.

**TDD school:** Not applicable — no production code is required for this
spike. The chunk-size arithmetic and preset tuples are inputs to US-022
(sender presets) and US-024 (broadcast barcode stream), where they will be
exercised by tests.

**Open questions:** None blocking. The 16-byte protocol-overhead reserve is a
placeholder; US-011–US-013 should confirm the actual header/data frame layout
size and this ticket's chunk-size column should be corrected then if the real
overhead differs meaningfully (the PRD's acceptance criteria for this ticket
only requires staying within the QR byte-mode capacity, which a smaller actual
overhead would still satisfy).
