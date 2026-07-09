# US-054: Add recorded video fixture release-gate tests

**Status:** in-review

**Labels:** `user-story`, `epic: testing`, `priority: must`, `type: test`
**Epic:** EPIC-10
**Depends on:** US-031, US-036, US-042
**Blocks:** —

## Story

As a **maintainer**, I want recorded optical fixtures as release gates, so that the
real screen-to-camera decode path is verified without manual runs.

## Context

Recorded video fixture tests are v1 release gates. Fixtures are short MP4/WebM
clips from the documented smoke setup, each with documented metadata.

## Acceptance Criteria

```gherkin
Feature: Recorded fixtures

  Scenario: Minimum fixture set gates release
    Given the fixture suite
    When it runs
    Then it includes a QR text transfer fixture, a QR binary file transfer
      fixture, and a degraded/partial capture fixture
    And it exercises text, file, and binary progress-grid behavior

  Scenario: Fixture metadata documented
    Given each fixture
    When it is added
    Then it documents payload type/description, expected result, expected SHA-256
      when applicable, sender settings, app and protocol versions, device/browser
      details, and lighting/capture conditions
```

## References

- PRD: _Testing and Release Gates_ (Recorded Video Fixtures).

## Analysis (2026-07-09)

**This ticket has a genuine capability block, of the same class already
recorded for US-056** (EPIC-08, Base64 transport cost spike): the PRD is
explicit that fixtures "must be short MP4 or WebM videos captured from the
official manual smoke setup or an equivalent documented setup," and each
fixture's mandatory metadata includes fields that only make sense for a real
physical recording — "Sender and receiver device/browser details" and
"Lighting and capture conditions." This automated coding environment has no
camera and no physical desktop+Android device pair. Fabricating plausible-
looking device/lighting metadata for a fixture that was never actually
camera-captured would misrepresent a release gate — exactly the kind of
dishonest fabrication this project's own established practice refuses to do
(see US-056's repo-memory note: "fabricating numbers would defeat the
ticket's purpose").

**What I did instead, to make real progress without faking the fixtures
themselves:**

1. Defined the fixture contract as code, not just prose: `FixtureMetadata`
   (`e2e/fixtures/fixture-metadata.ts`) is the PRD's required metadata list
   turned into a TypeScript interface, with `validateFixtureMetadata`
   throwing a specific "missing field X" error for a malformed sidecar —
   actionable feedback for whoever supplies a real fixture later, not a
   silent skip.
2. Built the actual consuming test, `e2e/recorded-fixtures.spec.ts`, which
   will run for real the moment fixture files exist: for each of the three
   required fixtures, it loads `<name>.webm` + `<name>.meta.json` from
   `e2e/fixtures/videos/`, and if present, feeds the recorded clip into the
   **real, unmodified receiver pipeline** — the actual `.receiver-screen__video`
   element, the actual `QrScanner.scanImage` engine, `decodeQrFrame`,
   `TransferCollection`, `TransferVerification` — by substituting only the
   camera's pixel source: `HTMLVideoElement.captureStream()` on a
   `<video>` playing the fixture clip stands in for `getUserMedia`'s real
   camera stream (the exact substitution EPIC-06's
   `receiver-camera-access-granted.spec.ts` already makes with Chromium's
   synthetic fake-camera device — same idea, fed by a real file instead).
   It asserts the fixture's own documented `expectedResult`
   (`verified`/`hash-mismatch`/`partial-progress-then-recovers`), and the
   `expectedSha256` when applicable. Any fixture whose files are absent is
   `test.skip()`-ed with a message naming exactly what to supply — the
   suite stays green without ever claiming to have decoded something it
   didn't.
3. **Validated the harness mechanism actually works** (not just compiles):
   built a throwaway (never committed) Playwright script that recorded a
   real sender broadcast via canvas capture and fed the resulting `.webm`
   through the exact harness code path. The `getUserMedia` override and
   "Camera access granted" hand-off to the real receiver pipeline worked
   correctly on the first successful attempt. Getting a full decode also
   requires the recorded clip to render the QR legibly (no torn/partial
   frames from an unsynchronized capture loop) — a synthetic canvas
   recording needs its own careful frame-timing work to achieve that
   reliably, and even a fully polished synthetic recording still would not
   be a real camera capture with real lighting/device characteristics.
   Investing further in a synthetic stand-in has diminishing returns given
   the PRD wants the real thing; this validation's purpose (proving the
   harness's plumbing is correct) was already met, so I stopped there and
   discarded the throwaway script and its generated video.
4. Documented the required fixture pair and an example metadata file in
   `e2e/fixtures/README.md`, and left `e2e/fixtures/videos/` empty (a
   `.gitkeep` only) pending real recordings.

**Next step for a future run/maintainer**: record the three clips per the
official manual smoke setup (US-055's pairing: desktop Chromium sender,
Android Chromium receiver, normal office lighting), name them
`qr-text-transfer.webm`, `qr-file-transfer.webm`,
`degraded-partial-capture.webm`, write each a `.meta.json` sidecar matching
`FixtureMetadata`, and drop both into `e2e/fixtures/videos/` — `pnpm test:e2e`
will then exercise them automatically; no test code changes needed.

**TDD school**: N/A for the harness itself in the usual red-green sense —
there is no fixture to drive a failing assertion yet. The harness was built
test-first in spirit (skip-by-default behavior verified, then the real
decode path manually validated against a throwaway recording) rather than
committing untested plumbing.

**Edge cases from the Gherkin**: the `degraded-partial-capture` fixture's
assertion deliberately checks progress is NOT yet 100% at some point before
requiring eventual `VERIFIED` — proving the fixture really is degraded/
partial rather than a clean single pass, per the AC's "exercises progress
and recovery behavior."

**Open questions**: none for the harness. The fixture recordings themselves
remain the open item, tracked here rather than silently dropped.

## Progress note (2026-07-09, real fixtures supplied)

The user recorded and supplied real clips from an actual desktop Chromium
sender + Android Chromium receiver pair (per the official smoke setup).

Two bugs surfaced and were fixed against the first real fixture:

1. `page.route()` does not intercept an `<video src>` element's request in
   this Chromium/Playwright combination, and `page.addInitScript()` appears
   to throw before installing the `getUserMedia` override (likely from
   touching the DOM too early in the document lifecycle) — Playwright does
   not surface that in-page failure to the test, so the override silently
   never took effect and the *real* camera API ran instead, prompting for a
   genuine permission grant. This was the fix I had already validated in the
   (discarded) throwaway script above but had not yet ported into the
   shipped `recorded-fixtures.spec.ts` — a real process gap: proving a fix
   works and shipping that exact fix are two different steps. Fixed by
   serving the video as a `blob:` URL (no interception needed) and installing
   the override via `page.evaluate()` right after `page.goto()`.
2. A stray non-hex character in one supplied `expectedSha256` value (caught
   during review, fixed by the user).

**Result**: `qr-text-transfer` and `qr-file-transfer` now both decode and
verify for real through the unmodified receiver pipeline, and are committed
(`e2e/fixtures/videos/qr-text-transfer.{mp4,meta.json}`,
`qr-file-transfer.{mp4,meta.json}`).

**Still open**: the third required fixture, `degraded-partial-capture`, has
not been supplied yet. Per the AC's "Minimum required fixture set" (text +
file + degraded/partial capture, all three), this ticket is **2 of 3
complete** — left `in-progress`, not `in-review`/`done`, until the third
fixture lands or the user explicitly accepts partial completion.

## Progress note (2026-07-09, all three fixtures supplied)

The user supplied the third and final fixture, `degraded-partial-capture`
(handheld, real capture degradation: shaky aim, temporarily hidden from
view), recorded from the same real desktop Chromium + Android Chromium
pair. All three fixtures now decode and verify through the unmodified
receiver pipeline: `qr-text-transfer`, `qr-file-transfer`,
`degraded-partial-capture`. 355 unit tests, `tsc --noEmit`, and 65 e2e tests
(zero skipped) all green.

**Minor observation, not acted on**: `degraded-partial-capture.meta.json`
sets `expectedResult: "verified"` rather than
`"partial-progress-then-recovers"` — the harness still passes either way
(both branches ultimately require `VERIFIED`), but the more specific value
would additionally assert progress dipped below 100% at some point before
recovering, matching the AC's "exercises progress and recovery behavior"
more precisely. Left as the user's choice to change or not; not a blocker.

The AC's minimum required fixture set is now fully satisfied. Status moved
to `in-review`.
