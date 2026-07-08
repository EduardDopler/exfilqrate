# EPIC-08: Calibration

**Status:** todo

**Labels:** `epic`, `epic: calibration`, `priority: should`

## Summary

Let a user discover the fastest reliable QR configuration for the current devices
and conditions through a self-describing training sweep, then store and reuse the
result. Calibration is QR-only in v1 and never configures the sender
automatically.

## Goal

Replace manual trial and error with a measured, prominent settings recommendation
that can be reused across sessions.

## Scope

- Sender plays a fixed, self-describing training sequence.
- Receiver bins frames by embedded parameters and measures decode rate and
  goodput.
- Produce one prominent recommendation plus an optional alternatives table.
- Store the last result locally (allowlisted fields only) with protocol-version
  expiry.
- Reuse the stored result (display-only) and handle no-reliable-config outcomes.

## Out of Scope

- JAB calibration (future).
- Automatic sender configuration.

## Dependencies

- Depends on: EPIC-01, EPIC-03, EPIC-06 (camera), EPIC-05 (settings surface).

## Child User Stories

- US-045 Play the calibration training sequence
- US-046 Measure and recommend a calibration result
- US-047 Store the last calibration result locally
- US-048 Reuse the last calibration result with expiry
- US-049 Handle no reliable configuration found
- US-056 Measure Base64 transport cost versus raw-byte decoding

## References

- PRD: _Calibration Requirements_, _Calibration Storage_.
- System Use Cases: SI-2.
- Use Cases: UC-08, UC-09.
