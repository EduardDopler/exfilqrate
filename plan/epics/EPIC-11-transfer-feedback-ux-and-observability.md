# EPIC-11: Transfer Feedback, UX & Observability

**Status:** done

**Labels:** `epic`, `epic: feedback`, `priority: should`

## Summary

Give both actors clear, mostly visual feedback while a transfer is prepared,
running, and finished, and give developers the debug signal they need when
encoding or decoding fails. This epic also closes two state-hygiene defects in
which stale payload and result information survives a New Transfer or a payload
change.

## Goal

Make it obvious — at a glance, without reading technical text — what the app is
doing, how fast it is going, and when a screen has genuinely reset, while
adding an opt-in logging layer that surfaces the silent failures this codebase
has repeatedly hidden inside `catch` blocks.

## Scope

- Opt-in, namespaced debug logging to the browser console for the encode,
  decode, checksum, protocol, camera, and verification boundaries.
- A live payload summary on the Sender screen (characters, bytes, MIME,
  estimated source symbols, estimated duration) with a debounced SHA-256.
- A mostly visual Sender broadcast-progress indicator built on the systematic
  pass and repair-lap structure of the fountain stream (US-058), clearly
  labelled as sender-side, not receiver progress.
- Sender "offered" byte rate and receiver decoded-goodput byte rate.
- Clearing the Sender and Receiver screens on New Transfer.
- Resetting a stale review/broadcast when the payload changes after a Stop.
- Releasing the camera after a successful receive.

## Out of Scope

- Visual styling and theming of these elements (EPIC-12 dresses them).
- The receiver progress/ETA model itself (US-033) and the sender preflight
  estimate (US-026), which this epic reuses rather than replaces.

## Dependencies

- Depends on: EPIC-05 (Sender), EPIC-06 (Receiver), EPIC-07 (Integrity), which
  own the surfaces and state this epic instruments and corrects.

## Child User Stories

- US-059 Opt-in debug logging layer
- US-060 Live payload summary with debounced SHA-256
- US-061 Visual sender broadcast progress
- US-062 New Transfer clears Sender and Receiver screens
- US-063 Payload change resets a stale review after Stop
- US-064 Sender and receiver throughput readouts
- US-065 Release the camera after a successful receive

## References

- PRD: _Observability and Debugging_, _Sender Payload Feedback_,
  _Progress and ETA_, _Camera Lifecycle_.
- System Use Cases: SI-4 (camera lifecycle), SI-1 (frame stream structure).
- Use Cases: UC-01, UC-02, UC-03, UC-05, UC-06.

## Progress note (2026-07-10)

All seven children (US-059 through US-065) are implemented and committed,
one ticket per commit, on `epic/11-transfer-feedback-ux-and-observability`
(no cross-epic blocks — every dependency was already `done` on `main`).
Each is set `Status: in-review`. The epic itself stays `in-progress` (not
`done`) pending explicit review approval, per this project's established
convention. 398 unit tests, `tsc --noEmit`, Prettier, and 77 e2e tests are
all green on the epic branch. Ready for review and, on approval, merge into
`main`.

**Approved 2026-07-10** — all seven children and the epic itself marked
`done`, then merged into `main` (`--no-ff`).

