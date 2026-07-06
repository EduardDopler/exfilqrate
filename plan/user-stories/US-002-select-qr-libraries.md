# US-002: Evaluate and select QR encoder and decoder libraries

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
