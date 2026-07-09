# EPIC-08: Calibration

**Status:** in-progress (US-045–US-049 approved and done; US-056 remains open, needs real-device measurement this environment cannot perform)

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

## Progress note (2026-07-09)

Implemented: US-045 (training sequence), US-046 (measurement/recommendation),
US-047 (storage write), US-048 (reuse with expiry), US-049 (no-reliable-config
handling) — one commit each, on `epic/08-calibration`. Also fixed three gaps
found during manual review (all documented in their tickets' Analysis
sections): the sender's training sequence now loops indefinitely so a
late-joining receiver still sees every configuration (US-045); a calibration
sweep no longer runs a second, independent camera session alongside normal
receiving (US-046); and switching away from Receiver mode now actually
releases the camera instead of leaving it running in the background (US-030,
an unrelated pre-existing gap found in the same review).

**APPROVED 2026-07-09** ("Approved"): US-045, US-046, US-047, US-048, and
US-049 marked `done`. Merged `epic/08-calibration` into `main` (`--no-ff`).
The epic itself stays `in-progress`, not `done` — its sixth and last child,
US-056, remains open.

**US-056 (Base64 transport cost) is genuinely blocked, not by another
ticket, but by a capability this environment does not have.** Its own
acceptance criteria require measuring real end-to-end goodput on at least
one Chromium-with-`BarcodeDetector` device and one without (Safari best
effort) — an actual sender/receiver device pair, real cameras, real
lighting/distance conditions. There is no such hardware available to an
automated coding session, and fabricating measurement numbers would defeat
the entire point of the ticket (a real, evidence-based decision, not an
assumption). Left `todo`, untouched, for a human to run once real devices
are available. This is the epic's only remaining child.

Every other child is implemented, tested (Vitest + Playwright scaffold
coverage per this project's established camera-hardware convention — a
genuine camera-captured calibration sweep is deferred to EPIC-10's US-054,
same as every receiver ticket since EPIC-06), and documented. The epic
itself stays `in-progress` (not `done`) pending review approval and because
US-056 cannot be closed out here.

