# EPIC-06: Receiver Experience

**Status:** done

**Labels:** `epic`, `epic: receiver`, `priority: must`

## Summary

Everything the receiver does: granting camera access, detecting a transfer and
reading its header, joining mid-stream, showing progress and guidance,
visualizing the fill (text preview and binary grid), resolving competing
transfers, and delivering the verified payload.

## Goal

Let a receiver point a camera at the sender's screen and reliably obtain a
verified payload with clear feedback throughout.

## Scope

- Camera access with recovery guidance when unavailable.
- Automatic transfer detection and header display without an accept step.
- Late join via repeated headers.
- Progress bar, ETA, and aiming guidance.
- Text partial preview and binary progress grid.
- Competing-transfer conflict resolution.
- Delivery actions for text, image, and other files after verification.

## Out of Scope

- Sender behavior (EPIC-05).
- Hash verification internals (EPIC-07, consumed here).

## Dependencies

- Depends on: EPIC-02, EPIC-03, EPIC-04, EPIC-07.
- Related: EPIC-09 (protocol mismatch blocks receiving).

## Child User Stories

- US-030 Grant camera access with recovery guidance
- US-031 Detect a transfer and display its header
- US-032 Join a transfer already in progress
- US-033 Show progress and estimated remaining time
- US-034 Show contextual aiming guidance
- US-035 Preview partial text before verification
- US-036 Show the binary progress grid
- US-037 Resolve a competing-transfer conflict
- US-038 Deliver verified text
- US-039 Deliver a verified image
- US-040 Deliver a verified file

## References

- PRD: _Receiver Camera Access_, _Receiver Transfer Detection_, _Receiver
  Guidance_, _Progress and ETA_, _Progress Visualization_, _Integrity and
  Delivery_.
- Use Cases: UC-04, UC-05, UC-06, UC-07.

## Progress note (2026-07-07)

Completed and set to `done` on `epic/06-receiver-experience`: US-030 (Grant
camera access with recovery guidance), reviewed and approved.

Every remaining child story — US-031, US-032, US-033, US-034, US-035, US-036,
US-037, US-038, US-039, US-040 — is blocked, directly or transitively, on
US-031 (Detect a transfer and display its header). US-031 itself depends on
US-024 (Broadcast barcode stream), which belongs to EPIC-05 and is still
`todo` (EPIC-05 is in turn blocked on EPIC-07's US-041). None of this is a
same-branch `in-review` case — this is a genuine cross-epic block, not an
eligibility nuance. Next step once US-024 lands: resume this branch and do
US-031 next.

## Progress note (2026-07-08)

Resumed on `epic/06-receiver-experience` (merged `main` first to pick up
EPIC-05's completed US-024 and everything else landed since). **Completed,
reviewed, approved, and set to `done`:** US-031 (Detect a transfer and display
its header), US-032 (Join a transfer already in progress), US-033 (Show
progress and estimated remaining time), US-036 (Show the binary progress
grid), US-037 (Resolve a competing-transfer conflict), US-034 (Show
contextual aiming guidance), US-035 (Preview partial text before
verification).

Three genuine architecture gaps were found and fixed along the way (see each
ticket's own Analysis section and `09_architecture_decisions.adoc` for the
full detail): the per-frame checksum (US-013) was never actually written to
the wire; `qr-scanner`'s public decode API cannot deliver raw binary frame
bytes at all, requiring a Base64 transport-encoding step at the optical
layer only; and `luby-transform`'s per-block checksum turned out to be
load-bearing, not redundant as US-024 assumed, requiring the fountain
decoder to reassemble payloads itself instead of relying on the library's
own checksum-gated `getDecoded()`.

**Remaining children — US-038 (Deliver text), US-039 (Deliver image), US-040
(Deliver file) — are all blocked** on EPIC-07's US-042 (Receiver
verification), which is not part of this epic and has not been implemented
(EPIC-07 itself is `in-progress (blocked)`, last resumed 2026-07-07). This is
a genuine cross-epic block, not a same-branch eligibility nuance — US-042
lives on `epic/07-integrity-and-verification`, a different branch. **Next
step once EPIC-07's US-042 lands:** resume this branch and do US-038, then
US-039 and US-040 (which additionally depend on US-040 for US-039).

No further EPIC-06 ticket is eligible this run. Epic itself stays
`in-progress` (do NOT mark done) — three children remain blocked outside
this epic.

## Progress note (2026-07-08, resumed)

Resumed on `epic/06-receiver-experience` (merged `main` first to pick up
EPIC-07's `done` US-042, plus US-057/US-058 landed directly on `main`).
**Completed and set to `in-review`, one commit each:** US-038 (Deliver
verified text), US-040 (Deliver a verified file), US-039 (Deliver a verified
image) — done in that order since US-039 depends on US-040.

All three share a new `src/app/receiver/delivery.ts` (pure logic:
`decodeVerifiedText`, `suggestedFileName` with SI-3's dash-sanitization,
`supportsImageCopy`) and `src/app/receiver/ui/delivery-panel.ts`
(presentation, gated strictly on `TransferVerification` reporting
`"verified"` — never before). `isImageMimeType` (built for US-028's sender
thumbnail) was moved from `sender/payload.ts` into the mode-agnostic
`core/io/index.ts` so the receiver could reuse it for US-039's image
detection, a small justified refactor with no behavior change (verified by
the full suite staying green before any new US-039 code was added).

**Every EPIC-06 child story (US-030 through US-040) is now `done` or
`in-review`** — no ticket in this epic remains `todo` or blocked. This epic
is functionally complete; leaving `Status: in-progress` rather than `done`
per this project's convention (only mark an epic `done` once told all
reviews passed). 282 unit tests + `tsc --noEmit` + prettier + 45 e2e tests
all green on `epic/06-receiver-experience` as of this note.

## Progress note (2026-07-08, approved)

User reviewed and responded "Approved". US-038, US-039, and US-040 all set
`Status: done`. Every child story (US-030 through US-040) is now `done`.
Epic itself set `Status: done` and merged (`--no-ff`) into `main`.

