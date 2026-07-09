// US-054: Add recorded video fixture release-gate tests. This module holds
// the metadata schema every recorded fixture must satisfy (PRD "Testing and
// Release Gates" → Recorded Video Fixtures) and a loader used by
// `../recorded-fixtures.spec.ts`. A fixture is two files dropped into
// `e2e/fixtures/videos/`: `<name>.webm` (or `.mp4`) and a sidecar
// `<name>.meta.json` describing it. Fixtures are optional at test-run time —
// `recorded-fixtures.spec.ts` skips (rather than fails) any fixture whose
// files are not present, so the harness can be reviewed and merged before
// the actual recordings exist.

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Directory real fixture video files and their metadata sidecars live in. */
export const FIXTURES_DIR = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "videos",
);

/** The three release-gate fixtures the PRD requires as a minimum set. */
export type FixtureName =
  "qr-text-transfer" | "qr-file-transfer" | "degraded-partial-capture";

export const REQUIRED_FIXTURE_NAMES: readonly FixtureName[] = [
  "qr-text-transfer",
  "qr-file-transfer",
  "degraded-partial-capture",
];

/** What the fixture is expected to prove once decoded. */
export type ExpectedResult =
  "verified" | "hash-mismatch" | "partial-progress-then-recovers";

/**
 * Metadata every recorded fixture must document, per the PRD's "Recorded
 * Video Fixtures" section. All fields are mandatory except `expectedSha256`
 * (only meaningful when `expectedResult` is `"verified"`).
 */
export interface FixtureMetadata {
  /** File name of the video itself, relative to `FIXTURES_DIR`. */
  readonly videoFile: string;
  readonly payloadType: "text" | "file";
  readonly payloadDescription: string;
  readonly expectedResult: ExpectedResult;
  readonly expectedSha256?: string;
  readonly senderSettings: {
    readonly preset: string;
    readonly densityLevel: number;
    readonly eccLevel: string;
    readonly frameRate: number;
  };
  readonly appVersion: string;
  readonly protocolVersion: number;
  readonly senderDevice: string;
  readonly receiverDevice: string;
  readonly lighting: string;
  readonly captureConditions: string;
}

const REQUIRED_FIELDS: readonly (keyof FixtureMetadata)[] = [
  "videoFile",
  "payloadType",
  "payloadDescription",
  "expectedResult",
  "senderSettings",
  "appVersion",
  "protocolVersion",
  "senderDevice",
  "receiverDevice",
  "lighting",
  "captureConditions",
];

/** Throws with a specific message naming every missing/invalid field,
 * rather than a generic "malformed metadata" error, so a maintainer adding
 * a real fixture gets actionable feedback. */
export function validateFixtureMetadata(
  candidate: unknown,
): asserts candidate is FixtureMetadata {
  if (typeof candidate !== "object" || candidate === null) {
    throw new Error("fixture metadata must be a JSON object");
  }
  const missing = REQUIRED_FIELDS.filter(
    (field) => !(field in (candidate as Record<string, unknown>)),
  );
  if (missing.length > 0) {
    throw new Error(
      `fixture metadata is missing required field(s): ${missing.join(", ")}`,
    );
  }
  const record = candidate as Record<string, unknown>;
  if (
    record["expectedResult"] === "verified" &&
    typeof record["expectedSha256"] !== "string"
  ) {
    throw new Error(
      'fixture metadata must include "expectedSha256" when expectedResult is "verified"',
    );
  }
}

/**
 * Loads `<name>.meta.json` and confirms its referenced video file exists,
 * returning `undefined` (never throwing) when either file is absent — the
 * expected state until a maintainer supplies real recordings, per this
 * ticket's Analysis section. Throws only when a metadata file IS present
 * but fails schema validation, since that indicates a real mistake rather
 * than "not supplied yet".
 */
export function loadFixture(
  name: FixtureName,
): { metadata: FixtureMetadata; videoPath: string } | undefined {
  const metadataPath = path.join(FIXTURES_DIR, `${name}.meta.json`);
  if (!existsSync(metadataPath)) {
    return undefined;
  }
  const parsed: unknown = JSON.parse(readFileSync(metadataPath, "utf-8"));
  validateFixtureMetadata(parsed);
  const videoPath = path.join(FIXTURES_DIR, parsed.videoFile);
  if (!existsSync(videoPath)) {
    return undefined;
  }
  return { metadata: parsed, videoPath };
}
