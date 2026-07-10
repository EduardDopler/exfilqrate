# exfilqrate — Initial Backlog

This backlog turns the specification in [`src/docs/specs/`](../docs/specs/) into
GitHub-ready EPICs and User Stories. Each file is self-contained for copy-paste
into a GitHub issue. Titles double as suggested issue titles; the `Labels` line in
each file lists the labels to apply.

- EPICs: [`epics/`](epics/)
- User Stories: [`user-stories/`](user-stories/)

## Suggested GitHub labels

**Type:** `epic`, `user-story`, `type: spike`, `type: chore`, `type: test`,
`type: docs`, `type: safety`

**Priority (MoSCoW):** `priority: must`, `priority: should`, `priority: could`,
`priority: wont`

**Epic groups:** `epic: discovery`, `epic: foundation`, `epic: protocol`,
`epic: codec`, `epic: sender`, `epic: receiver`, `epic: integrity`,
`epic: calibration`, `epic: compatibility`, `epic: testing`, `epic: feedback`,
`epic: design`, `epic: docs`

**Area (optional):** `area: ui`, `area: core`, `area: media`, `area: storage`,
`area: pwa`

## How dependencies are marked

Every story lists `Depends on:` and `Blocks:` by story ID. When you create the
GitHub issues, replace those IDs with the real issue numbers (e.g. `Depends on:
#42`) so GitHub cross-links them.

## MoSCoW ordering

Priorities follow the PRD: v1-scope items are **Must**, valuable-but-deferrable
v1 items are **Should**, and nice-to-have edge cases are **Could**. Nothing here
is **Won't** (explicit non-goals such as JAB transfer and encryption are simply
absent). Within a priority, order follows dependencies — build top-down.

### Must (v1 core path)

| # | Story | Epic | Depends on |
|---|-------|------|-----------|
| US-001 | [Select fountain codec](user-stories/US-001-select-fountain-codec.md) | 01 | — |
| US-002 | [Select QR libraries](user-stories/US-002-select-qr-libraries.md) | 01 | — |
| US-003 | [Define preset mappings](user-stories/US-003-define-preset-mappings.md) | 01 | US-001, US-002 |
| US-004 | [Publish decision record](user-stories/US-004-publish-decision-record.md) | 01 | US-001..003 |
| US-005 | [Scaffold project](user-stories/US-005-scaffold-project.md) | 02 | — |
| US-006 | [Operation mode selection](user-stories/US-006-operation-mode-selection.md) | 02 | US-005 |
| US-007 | [Offline PWA caching](user-stories/US-007-offline-pwa-caching.md) | 02 | US-005 |
| US-008 | [Reset state on reload](user-stories/US-008-reset-state-on-reload.md) | 02 | US-005 |
| US-009 | [New Transfer reset](user-stories/US-009-new-transfer-reset.md) | 02 | US-008 |
| US-011 | [Header frame schema](user-stories/US-011-header-frame-schema.md) | 03 | US-004 |
| US-012 | [Data frame schema](user-stories/US-012-data-frame-schema.md) | 03 | US-004 |
| US-013 | [Per-frame checksum](user-stories/US-013-per-frame-checksum.md) | 03 | US-011, US-012 |
| US-014 | [Interleave header frames](user-stories/US-014-interleave-header-frames.md) | 03 | US-011 |
| US-015 | [Integer protocol version](user-stories/US-015-integer-protocol-version.md) | 03 | US-011, US-012 |
| US-016 | [Fountain encode](user-stories/US-016-fountain-encode.md) | 04 | US-001, US-012 |
| US-017 | [Fountain decode](user-stories/US-017-fountain-decode.md) | 04 | US-016, US-013 |
| US-019 | [Text payload input](user-stories/US-019-text-payload-input.md) | 05 | US-006 |
| US-020 | [File payload input](user-stories/US-020-file-payload-input.md) | 05 | US-006 |
| US-041 | [Sender SHA-256](user-stories/US-041-sender-sha256.md) | 07 | US-019, US-020 |
| US-044 | [Transfer ID entropy](user-stories/US-044-transfer-id-entropy.md) | 07 | US-005 |
| US-021 | [Payload review](user-stories/US-021-payload-review.md) | 05 | US-019, US-020, US-041, US-011 |
| US-022 | [Sender presets](user-stories/US-022-sender-presets.md) | 05 | US-003 |
| US-024 | [Broadcast barcode stream](user-stories/US-024-broadcast-barcode-stream.md) | 05 | US-016, US-021, US-022, US-002 |
| US-025 | [Abort and restart](user-stories/US-025-abort-and-restart.md) | 05 | US-024 |
| US-030 | [Camera access](user-stories/US-030-camera-access.md) | 06 | US-006 |
| US-031 | [Transfer detection](user-stories/US-031-transfer-detection.md) | 06 | US-030, US-002, US-011, US-024 |
| US-032 | [Join in progress](user-stories/US-032-join-in-progress.md) | 06 | US-031, US-014 |
| US-042 | [Receiver verification](user-stories/US-042-receiver-verification.md) | 07 | US-017, US-041, US-031 |
| US-033 | [Progress and ETA](user-stories/US-033-progress-and-eta.md) | 06 | US-031, US-018 |
| US-036 | [Binary progress grid](user-stories/US-036-binary-progress-grid.md) | 06 | US-018, US-031 |
| US-037 | [Competing transfer conflict](user-stories/US-037-competing-transfer-conflict.md) | 06 | US-031, US-025 |
| US-038 | [Deliver text](user-stories/US-038-deliver-text.md) | 06 | US-042, US-035 |
| US-040 | [Deliver file](user-stories/US-040-deliver-file.md) | 06 | US-042 |
| US-050 | [Diagnostics versions](user-stories/US-050-diagnostics-versions.md) | 09 | US-005 |
| US-051 | [Protocol mismatch block](user-stories/US-051-protocol-mismatch-block.md) | 09 | US-015, US-050 |
| US-053 | [Automated test suite](user-stories/US-053-automated-test-suite.md) | 10 | US-017, US-025, US-042, US-047 |
| US-054 | [Recorded video fixtures](user-stories/US-054-recorded-video-fixtures.md) | 10 | US-031, US-036, US-042 |
| US-055 | [Manual smoke checklist](user-stories/US-055-manual-smoke-checklist.md) | 10 | US-024, US-038, US-040 |
| US-029 | [Flashing warning](user-stories/US-029-flashing-warning.md) | 05 | US-021 |
| US-058 | [Seed-derived symbol indices](user-stories/US-058-seed-derived-symbol-indices.md) | 03 | US-012, US-016, US-017, US-024, US-032 |

### Should (valuable, deferrable within v1)

| # | Story | Epic | Depends on |
|---|-------|------|-----------|
| US-010 | [Non-blocking PWA update](user-stories/US-010-non-blocking-pwa-update.md) | 02 | US-007 |
| US-018 | [Codec progress reporting](user-stories/US-018-codec-progress-reporting.md) | 04 | US-017 |
| US-023 | [Manual/advanced settings](user-stories/US-023-manual-advanced-settings.md) | 05 | US-022 |
| US-026 | [Receiver may be done](user-stories/US-026-receiver-may-be-done.md) | 05 | US-024, US-033 |
| US-027 | [JAB disabled](user-stories/US-027-jab-disabled.md) | 05 | US-022 |
| US-028 | [Image thumbnail preflight](user-stories/US-028-image-thumbnail-preflight.md) | 05 | US-021 |
| US-057 | [Derive chunk size](user-stories/US-057-derive-chunk-size.md) | 05 | US-023, US-024 |
| US-034 | [Aiming guidance](user-stories/US-034-aiming-guidance.md) | 06 | US-031 |
| US-035 | [Partial text preview](user-stories/US-035-partial-text-preview.md) | 06 | US-018, US-031 |
| US-039 | [Deliver image](user-stories/US-039-deliver-image.md) | 06 | US-042, US-040 |
| US-043 | [Verified indicator](user-stories/US-043-verified-indicator.md) | 07 | US-042 |
| US-045 | [Calibration training sequence](user-stories/US-045-calibration-training-sequence.md) | 08 | US-002, US-011 |
| US-046 | [Calibration measurement](user-stories/US-046-calibration-measurement.md) | 08 | US-045, US-030 |
| US-047 | [Calibration storage](user-stories/US-047-calibration-storage.md) | 08 | US-046 |
| US-052 | [Unavailable features](user-stories/US-052-unavailable-features.md) | 09 | US-050 |
| US-059 | [Debug logging layer](user-stories/US-059-debug-logging-layer.md) | 11 | US-005 |
| US-060 | [Live payload summary](user-stories/US-060-live-payload-summary.md) | 11 | US-019, US-020, US-041, US-057 |
| US-061 | [Visual sender broadcast progress](user-stories/US-061-visual-sender-broadcast-progress.md) | 11 | US-024, US-058 |
| US-062 | [New Transfer clears screens](user-stories/US-062-new-transfer-clears-screens.md) | 11 | US-009 |
| US-063 | [Payload change resets review](user-stories/US-063-payload-change-resets-review.md) | 11 | US-021, US-025 |
| US-065 | [Release camera after success](user-stories/US-065-release-camera-after-success.md) | 11 | US-030, US-042 |
| US-066 | [Design brief and structure map](user-stories/US-066-design-brief-and-structure-map.md) | 12 | US-059..065 |
| US-067 | [Design foundations and theming](user-stories/US-067-design-foundations-and-theming.md) | 12 | US-066 |
| US-073 | [Build/run prerequisites](user-stories/US-073-build-run-prerequisites.md) | 13 | US-005 |

### Could (edge cases, polish)

| # | Story | Epic | Depends on |
|---|-------|------|-----------|
| US-048 | [Reuse calibration](user-stories/US-048-reuse-calibration.md) | 08 | US-047 |
| US-049 | [No reliable config](user-stories/US-049-no-reliable-config.md) | 08 | US-046 |
| US-056 | [Base64 transport cost](user-stories/US-056-base64-transport-cost.md) | 08 | US-046, US-031 |
| US-064 | [Throughput readouts](user-stories/US-064-throughput-readouts.md) | 11 | US-024, US-033 |
| US-068 | [Style app shell](user-stories/US-068-style-app-shell.md) | 12 | US-067 |
| US-069 | [Style Sender screen](user-stories/US-069-style-sender-screen.md) | 12 | US-067 |
| US-070 | [Style Receiver screen](user-stories/US-070-style-receiver-screen.md) | 12 | US-067 |
| US-071 | [Style Calibration](user-stories/US-071-style-calibration.md) | 12 | US-067 |
| US-072 | [Motion, celebration, accessibility](user-stories/US-072-motion-celebration-accessibility.md) | 12 | US-067 |
| US-074 | [Documentation overview](user-stories/US-074-documentation-overview.md) | 13 | US-073 |

## Dependency graph (high level)

```mermaid
flowchart TD
  E01[EPIC-01 Discovery] --> E03[EPIC-03 Protocol]
  E01 --> E04[EPIC-04 Codec]
  E02[EPIC-02 Foundation] --> E05[EPIC-05 Sender]
  E02 --> E06[EPIC-06 Receiver]
  E03 --> E04
  E03 --> E07[EPIC-07 Integrity]
  E04 --> E05
  E04 --> E06
  E07 --> E05
  E07 --> E06
  E03 --> E09[EPIC-09 Compatibility]
  E01 --> E08[EPIC-08 Calibration]
  E06 --> E08
  E05 --> E10[EPIC-10 Testing]
  E06 --> E10
  E07 --> E10
  E05 --> E11[EPIC-11 Feedback/UX]
  E06 --> E11
  E07 --> E11
  E11 --> E12[EPIC-12 Design]
  E02 --> E13[EPIC-13 Documentation]
```

## Notes on INVEST

Each story is written to be **I**ndependent (explicit dependencies where
unavoidable), **N**egotiable (acceptance criteria describe outcomes, not
implementation), **V**aluable (tied to a PRD requirement or use case),
**E**stimable (narrow scope), **S**mall (one coherent behavior), and
**T**estable (Gherkin acceptance criteria).
