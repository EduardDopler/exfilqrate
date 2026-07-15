# EPIC-05: Sender Experience

**Status:** done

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
- Preset settings (Reliable, Balanced, Fast, Aggressive) plus manual/advanced.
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
- US-057 Derive chunk size from density and ECC

## References

- PRD: _Sender Payload Input_, _Sender Payload Review_, _Sender Settings_,
  _Barcode Formats_, _Sender Transmission Behavior_.
- Use Cases: UC-01, UC-02, UC-03.

## Progress note (2026-07-07 18:55)

Completed and set to `in-review` on `epic/05-sender-experience`: US-019, US-020,
US-022, US-023, US-027 (one commit each).

Every remaining child story — US-021, US-024, US-025, US-026, US-028, US-029 —
is blocked, directly or transitively, on US-041 (Sender SHA-256), which belongs
to EPIC-07 and is still `todo`. US-021 (Review the payload before sending) is
the first to need it (the review screen must show the SHA-256 hash); US-024,
US-025, US-028, and US-029 all depend on US-021 in turn, and US-026 depends on
US-024. None of this is a same-branch `in-review` case — EPIC-07 has not been
started, so this is a genuine cross-epic block, not an eligibility nuance.

## Progress note (2026-07-08)

EPIC-07's US-041 landed and merged to `main`; resumed this branch (fast-forward
merge of `main` in) and completed, one commit each: US-021 (Payload review),
US-024 (Broadcast the barcode stream), US-025 (Abort and restart), US-029
(Flashing warning — already satisfied by US-021, documentation-only commit),
US-028 (Image thumbnail on preflight). All now `in-review`.

Only **US-026** (Signal that the receiver may be done) remains, and it is still
genuinely blocked: it depends on US-033 (Progress and ETA), which belongs to
EPIC-06 and is still `todo` there (EPIC-06 itself only just became unblockable
now that this epic's US-024 is done, but no EPIC-06 work has happened in this
run — never work two epics' branches in one run). This epic stays
`in-progress (blocked)` until EPIC-06 delivers US-033.

This epic cannot be completed until EPIC-07 (or at least US-041) lands. Do not
mark this epic `done` yet.

## Progress note (2026-07-09)

EPIC-06's US-033 (Progress and ETA) landed and is `done`, unblocking the last
remaining child. Completed on this branch (merged `main` in first,
fast-forward): **US-026** (Signal that the receiver may be done) — a new
`sender/estimate.ts` computes a theoretical preflight estimate from the
sender's own settings (no observed feedback), and `ui/broadcast-view.ts`
shows an unobtrusive hint once streaming has run about 20% past that
estimate, wording it so only the receiver can confirm success. Set
`in-review`.

Every child story of EPIC-05 (US-019, US-020, US-021, US-022, US-023, US-024,
US-025, US-026, US-027, US-028, US-029, US-057) is now `done` or `in-review` —
none remain `todo` or blocked. This epic is feature-complete and ready for
review; leaving `Status` as `in-progress` rather than `done` since that
requires explicit review approval, per project convention.

## Review approval (2026-07-09)

Approved by the user ("Approved"). US-026 and US-057 (the two remaining
`in-review` children) are now `done`, and this epic itself is `done` — every
one of its 12 children (US-019 through US-029, US-057) is `done`, no
partial/blocked children remain.
