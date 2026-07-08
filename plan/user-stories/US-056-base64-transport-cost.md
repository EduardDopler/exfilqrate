# US-056: Measure Base64 transport cost versus raw-byte decoding

**Status:** todo

**Labels:** `user-story`, `epic: calibration`, `priority: could`, `type: spike`, `area: media`
**Epic:** EPIC-08
**Depends on:** US-046, US-031

## Story

As the **project team**, I want to measure end-to-end goodput with the current
Base64 optical transport encoding against a raw-byte decoding path on real
devices, so that we can decide whether the ~33% Base64 capacity cost is worth
the native `BarcodeDetector` decode speed it buys.

## Context

`US-031` found that `qr-scanner`'s webcam API and the browser-native
`BarcodeDetector` both return only a decoded *string* (a UTF-8 decode of the
byte-mode payload), never the raw bytes. Arbitrary binary frame bytes almost
never survive that, so the receiver Base64-encodes frame bytes at the optical
transport layer (`core/codec/qr`'s `renderQrFrame`/`decodeQrFrame`), costing a
flat 4:3 (~33%) capacity expansion — every preset now ships ~25% less per
frame than its raw QR capacity (see the revised `US-003` / ADR 9 preset
table).

This is a genuine tradeoff, not a clear win either way:

- **Base64 + native `BarcodeDetector` (current):** −25% per-frame capacity, but
  keeps the fast native decode path (`qr-scanner` benchmarks it at 2–8× a
  pure-JS decoder's read rate). On low-end phones, decode *rate* — frames
  successfully read per second — is often the real goodput bottleneck, not
  per-frame byte capacity, so paying capacity for read rate can be net
  positive.
- **Raw-byte decoding (no transport cost):** 0% capacity overhead, but the
  only way to obtain raw bytes is to force a JS/WASM decoder we control
  (a bundled `jsQR` worker that forwards its `binaryData`, or `zxing-wasm`),
  giving up the native fast path — likely worse on exactly the low-end
  devices we care about.

The right resolver is a real-device measurement, which belongs in calibration
(EPIC-08), not a code change made on assumption.

## Acceptance Criteria

```gherkin
Feature: Base64 transport cost measurement

  Scenario: Compare goodput of both decode paths
    Given a fixed test payload and a representative device and lighting
    When the same transfer is received via the Base64 + native detector path
      and via a raw-byte JS/WASM decode path
    Then end-to-end goodput (verified bytes per second) is measured for each

  Scenario: Record a recommendation
    Given both paths have been measured across representative devices
    When the results are compared
    Then a decision is recorded (keep Base64, or adopt raw-byte decoding) with
      the measured evidence, updating ADR 9 and the preset table if changed
```

- Measurement covers at least one Chromium-with-`BarcodeDetector` device and
  one without (Safari best effort), since the tradeoff inverts when the native
  fast path is unavailable.
- Outcome updates ADR 9's decoder decision and, if the transport encoding
  changes, the `US-003` / ADR 9 preset chunk-size column.

## References

- PRD: _Required Technical Discovery_, _Compatibility Requirements_.
- arc42: `09_architecture_decisions.adoc` (ADR 5 — `US-031` post-implementation
  finding; ADR 9 preset capacities).
- System Use Cases: SI-1 (optical transport note), SI-2 (calibration).
- Related: US-002 (QR library selection), US-031 (receiver decode path).
