# US-002: Evaluate and select QR encoder and decoder libraries

**Status:** in-review

**Labels:** `user-story`, `epic: discovery`, `priority: must`, `type: spike`
**Epic:** EPIC-01
**Depends on:** —
**Blocks:** US-024, US-031

## Story

As the **project team**, I want to choose the QR encoder and decoder libraries,
so that the sender can render QR frames and the receiver can decode them reliably
from a live camera feed.

## Context

QR is the required v1 transfer format. Libraries must support byte mode, run
offline as ESM assets, and decode fast enough for live camera use on basic mobile
devices.

## Acceptance Criteria

```gherkin
Feature: QR library selection

  Scenario: Encoder and decoder are chosen
    Given candidate QR encode and decode libraries have been surveyed
    When each is assessed for license, Chromium support, Safari best effort,
      offline PWA fit, byte-mode capacity, and live-decode performance
    Then an encoder and a decoder are selected
    And both carry permissive, no-copyleft licenses
```

- Decoder performance risk for live camera use is measured or estimated.
- Byte-mode capacity per QR version/ECC is captured to inform US-003.
- Outcome feeds the decision record (US-004).

## References

- PRD: _Barcode Formats_, _Required Technical Discovery_, _Compatibility
  Requirements_.

## Analysis (2026-07-07 10:30)

**Approach:** This is a spike/decision ticket (EPIC-01). The deliverable is a
documented library choice, not production code. I surveyed candidate QR
encoder and decoder libraries reachable from npm, weighing them against the
PRD's _Barcode Formats_, _Compatibility Requirements_, and _Required Technical
Discovery_ sections and the project's dependency/license policy. The sender
and receiver have different needs, so encoder and decoder are evaluated
separately.

**Encoder candidates surveyed:**

| Candidate | License | Runtime | Notes |
|---|---|---|---|
| [`qrcode`](https://www.npmjs.com/package/qrcode) (`soldair/node-qrcode`) | MIT | Pure JS, works in browser and Node | 13M+ weekly downloads, actively maintained, byte/numeric/alphanumeric/Kanji modes with automatic segment optimization, explicit `errorCorrectionLevel` and `version` options, renders to `<canvas>`, SVG, or data URL. Ships a precompiled browser bundle alongside ESM/CJS builds. |
| [`qrcode-generator`](https://www.npmjs.com/package/qrcode-generator) | MIT | Pure JS | Smaller and older; manual mode selection only, no built-in canvas/SVG renderer, less active maintenance. |
| `zxing-wasm` writer subpath | MIT (project code) + Apache-2.0 (`zxing-cpp` core) + BSD-3-Clause (`zint`) | WASM | Can also write QR codes, but pulls in a ~636 KB-plus WASM binary and an async module-instantiation step purely for encoding, which is unnecessary weight for the sender when a small pure-JS encoder suffices. |

**Decoder candidates surveyed:**

| Candidate | License | Runtime | Notes |
|---|---|---|---|
| [`qr-scanner`](https://www.npmjs.com/package/qr-scanner) (`nimiq/qr-scanner`) | MIT | Pure JS, runs in a Web Worker | Purpose-built for continuous webcam scanning: manages the `<video>` → canvas → decode loop, throttles scan rate (`maxScansPerSecond`, default 25), restricts/downscales the scan region for performance, and transparently uses the browser's native `BarcodeDetector` API when available for near-native decode speed. Benchmarked by the author at 2–3x (up to 8x) the detection rate of plain `jsQR`-based scanners, with no false-positive misreads in that benchmark. ~16 KB gzipped (~5.6 KB when `BarcodeDetector` is used). |
| [`jsqr`](https://www.npmjs.com/package/jsqr) (`cozmo/jsQR`) | Apache-2.0 | Pure JS | Decodes only from raw `ImageData`; no webcam/video integration, worker management, or scan-region optimization is provided out of the box — that plumbing would have to be hand-built and kept off the main thread ourselves. Last published 5 years ago. |
| `zxing-wasm` reader subpath | MIT (project code) + Apache-2.0 (`zxing-cpp` core) | WASM | Actively maintained (published within the last month), broad format support and `tryHarder` accuracy options, but ships a ~1 MB WASM binary purely for QR and requires building our own webcam capture/frame-feed loop, since it only exposes a `readBarcodes(image)` function. Kept as a fallback if `qr-scanner`'s detection rate proves insufficient. |
| `@zxing/library` / `@zxing/browser` | Apache-2.0 | Pure JS | The project's own README states it is in "maintenance mode only" with "no active development or roadmap" and is actively seeking a new maintainer — too much long-term risk for a v1 dependency despite the permissive license. |

**Decision:** Adopt **`qrcode`** (MIT) as the QR encoder and **`qr-scanner`**
(MIT) as the QR decoder.

**Rationale:**

- **License:** Both are MIT, satisfying the PRD's preferred-license tier with
  no GPL/AGPL/LGPL or unclear obligations.
- **Browser/offline fit:** Both are pure JavaScript/TypeScript-typed packages
  with ESM builds and no native/WASM toolchain, keeping bundle size and
  offline-PWA caching simple — the whole point of the _Required Technical
  Discovery_ integration-cost criterion.
- **Byte-mode capacity:** `qrcode` supports byte mode directly and exposes
  `errorCorrectionLevel` (`L`/`M`/`Q`/`H`) and `version` (1–40) as first-class
  options. Its documented byte-mode capacity table gives the raw numbers
  US-003 needs for preset mappings:

  | ECC level | Max bytes (version 40) |
  |---|---|
  | L (~7% recovery) | 2,953 |
  | M (~15% recovery) | 2,331 |
  | Q (~25% recovery) | 1,663 |
  | H (~30% recovery) | 1,273 |

- **Chromium support / Safari best effort:** `qr-scanner`'s worker-based
  design and use of the standards-track `BarcodeDetector` API (supported in
  Chromium, absent in Safari, where it transparently falls back to its
  bundled JS decoder) map directly onto the PRD's "Chromium supported, Safari
  best effort" compatibility tier without any code branching on our side.
- **Decoder performance risk (live camera use):** This is the PRD's explicit
  discovery requirement. `qr-scanner` is estimated, not measured on real
  target hardware, to be adequate: it exists specifically to make webcam QR
  scanning fast (frame throttling, scan-region downscaling, native detector
  fast path, off-main-thread decoding) and its own benchmark reports several
  times the detection rate of a naive `jsQR` loop. Actual on-device
  measurement is deferred to US-030 (camera access) and US-034 (aiming
  guidance), where a live camera feed first becomes available to test
  against.
- **Fountain-code interplay:** Neither library constrains how fountain
  symbols are packed into frames; `luby-transform`'s binary blocks (US-001)
  are encoded as byte-mode payloads, independent of this choice.

**Rejected alternatives:**

- `qrcode-generator`: rejected for the encoder role — no built-in canvas/SVG
  rendering and less active maintenance than `qrcode`, with no offsetting
  advantage.
- `zxing-wasm` (writer and reader): rejected for v1 due to the WASM binary
  size and async module-instantiation cost, and because it leaves all webcam
  capture/frame-loop/worker plumbing to be hand-built. Its actively
  maintained, broad-format, high-accuracy ZXing-C++ core makes it the
  strongest fallback if `qr-scanner`'s detection rate proves insufficient on
  real devices.
- `jsqr`: rejected as the primary decoder — no webcam integration or
  worker/off-main-thread support is provided, so it would require building
  the same plumbing `qr-scanner` already provides, and it has had no releases
  in 5 years. (Note: `qr-scanner` itself is built on an improved, bundled fork
  of `jsQR`'s decoding core, so its detection algorithm lineage is not
  discarded, only its lack of camera-loop tooling.)
- `@zxing/library` / `@zxing/browser`: rejected due to the project's own
  "maintenance mode only" status and stated lack of an active maintainer,
  despite a permissive license and broad format support.

**Remaining risks (carried into US-024/US-031 and later camera-facing
tickets):**

- `qr-scanner`'s last npm publish was 4 years ago. It is small (one bundled
  dependency, no transitive dependency tree) and stable, but if a critical bug
  surfaces, a fork or patch may be needed rather than an upstream fix.
- Live decode performance is currently an estimate based on the library's
  documented design and the author's published benchmark, not a measurement on
  exfilqrate's actual frame rate/density/motion combination. US-030 (camera
  access) and US-034 (aiming guidance) should capture a real measurement once
  a camera feed and rendered frames exist, and fall back to `zxing-wasm` if
  the native-detector-absent (Safari) path proves too slow.
- `BarcodeDetector` availability varies by browser and OS version; on
  browsers without it, `qr-scanner` falls back to its bundled JS decoder,
  which is slower. This is consistent with the PRD's "Safari best effort" tier
  and is not a v1 blocker.

**TDD school:** Not applicable — no production code is required for this
spike. Implementation-level TDD choices are deferred to the tickets that
render QR frames (Epic 05) and decode them from a camera feed (Epic 06).

**Open questions:** None blocking. Whether to add `zxing-wasm` as a
Safari-specific fallback decoder can be revisited once real-device decode
performance is measured.
