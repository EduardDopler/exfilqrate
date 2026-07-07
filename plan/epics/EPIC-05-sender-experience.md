# EPIC-05: Sender Experience

**Status:** todo

**Labels:** `epic`, `epic: sender`, `priority: must`

## Summary

Everything the sender does: entering text or selecting a file, reviewing the
payload before sending, choosing presets or manual settings, and driving the
barcode stream including abort and restart.

## Goal

Let a sender confidently prepare a payload and broadcast it as a reliable barcode
stream, with clear review and control.

## Scope

- Text mode (UTF-8, no normalization) and File mode (exact bytes + metadata).
- Preflight review screen with type, size, hash, transfer ID, protocol version,
  and image thumbnail.
- Preset settings (Reliable, Balanced, Fast, Maximum) plus manual/advanced.
- Transmission start/stop, continuous streaming, and abort/restart with a new
  transfer ID.
- Sender-side "receiver may be done" message and flashing warning.
- JAB visible but disabled with explanation.

## Out of Scope

- Receiver behavior (EPIC-06).
- Calibration (EPIC-08).

## Dependencies

- Depends on: EPIC-02, EPIC-03, EPIC-04, EPIC-07 (SHA-256).
- Related: EPIC-08 (settings can be populated from calibration).

## Child User Stories

- US-019 Enter a text payload
- US-020 Select a file payload
- US-021 Review the payload before sending
- US-022 Choose a sender preset
- US-023 Adjust manual and advanced settings
- US-024 Broadcast the barcode stream
- US-025 Abort and restart under a new transfer ID
- US-026 Signal that the receiver may be done
- US-027 Show JAB as a disabled future format
- US-028 Preview an image thumbnail on preflight
- US-029 Warn about rapid flashing

## References

- PRD: _Sender Payload Input_, _Sender Payload Review_, _Sender Settings_,
  _Barcode Formats_, _Sender Transmission Behavior_.
- Use Cases: UC-01, UC-02, UC-03.
