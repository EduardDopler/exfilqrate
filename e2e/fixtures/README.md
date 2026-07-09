# Recorded video fixtures (US-054)

`e2e/recorded-fixtures.spec.ts` gates a release on three recorded clips (per
the PRD's _Testing and Release Gates → Recorded Video Fixtures_):

1. `qr-text-transfer` — a QR text transfer that verifies successfully.
2. `qr-file-transfer` — a QR binary file transfer that verifies successfully.
3. `degraded-partial-capture` — a clip with real capture degradation (motion
   blur, glare, partial framing, or similar) that still eventually recovers
   a verified transfer, exercising progress and recovery behavior.

Each fixture is a pair of files dropped into this directory:

- `<name>.webm` or `<name>.mp4` — the recorded clip, matching the official
  manual smoke setup (desktop Chromium sender, Android Chromium receiver,
  normal office lighting) or an equivalent documented setup.
- `<name>.meta.json` — metadata matching the `FixtureMetadata` interface in
  `fixture-metadata.ts`. Example:

  ```json
  {
    "videoFile": "qr-text-transfer.webm",
    "payloadType": "text",
    "payloadDescription": "42-character English sentence, Balanced preset",
    "expectedResult": "verified",
    "expectedSha256": "…64 hex chars…",
    "senderSettings": {
      "preset": "Balanced",
      "densityLevel": 9,
      "eccLevel": "M",
      "frameRate": 5
    },
    "appVersion": "0.1.0",
    "protocolVersion": 1,
    "senderDevice": "MacBook Pro 14\" (2023), Chrome 126",
    "receiverDevice": "Pixel 7, Chrome for Android 126",
    "lighting": "Normal office fluorescent lighting",
    "captureConditions": "Handheld, ~25cm from screen, no glare"
  }
  ```

`recorded-fixtures.spec.ts` skips (does not fail) any fixture whose files are
not yet present, so this suite can be reviewed and merged before the actual
recordings exist. See US-054's Analysis section for why those recordings
must come from a maintainer with real desktop + Android hardware — this
automated environment has no camera and cannot honestly fabricate the
device/lighting metadata the PRD requires.
