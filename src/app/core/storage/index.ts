// Storage Guard (see arc42 05_building_block_view.adoc).
// Implemented starting with US-047 (Calibration storage).
//
// The ONE entity ever persisted (`supplementary-entity-model.adoc`'s
// `CalibrationResult`, C-11): everything else in this app is in-memory only
// and resets on reload. Schema mirrors SI-1's sibling SI-2 JSON schema
// field-for-field. @see US-047

/** Local storage key for the stored calibration result (SI-2). */
export const CALIBRATION_STORAGE_KEY = "exfilqrate_calibration_v1";

/** QR error-correction level. Calibration is QR-only in v1. */
export type CalibrationEccLevel = "L" | "M" | "Q" | "H";

/** Preset name a recommendation may match, or `"Custom"` when it names an
 * explicit settings tuple instead (SI-2's schema enum). Duplicated here
 * rather than importing `sender/settings`'s `PresetName`, matching this
 * codebase's established pattern of each layer defining its own small,
 * identical union rather than a cross-layer import (see `EccLevel`, defined
 * independently in `core/protocol`, `core/codec/qr`, and `sender/settings`). */
export type CalibrationRecommendedPresetLabel =
  "Reliable" | "Balanced" | "Fast" | "Aggressive" | "Custom";

/**
 * The one JSON object ever written to `localStorage`, matching SI-2's
 * schema exactly. `v` is the protocol version this record was captured
 * under (SI-2's schema names it just `"v"`, with no separate
 * `protocolVersion` field — see this ticket's Analysis for why this is the
 * intended reading) and governs expiry (C-10): a stored record is valid
 * only while `v` equals the current protocol version.
 */
export interface CalibrationStorageRecord {
  readonly v: number;
  /** UNIX timestamp of calibration completion, in milliseconds. */
  readonly timestamp: number;
  readonly deviceLabel?: string;
  readonly format: "QR";
  readonly frameRate: number;
  readonly eccLevel: CalibrationEccLevel;
  readonly symbolDensity: number;
  readonly measuredDecodeRate: number;
  readonly estimatedThroughputBps: number;
  readonly recommendedPreset: CalibrationRecommendedPresetLabel;
}

/** Result code raised when a calibration write cannot be completed (storage
 * blocked, e.g. private browsing, or over quota). Calibration storage is
 * optional: the app must keep working with default presets either way. */
export const ERR_STORAGE_UNAVAILABLE = "ERR_STORAGE_UNAVAILABLE";

export type WriteCalibrationResultOutcome =
  | { readonly ok: true }
  | { readonly ok: false; readonly code: typeof ERR_STORAGE_UNAVAILABLE };

/**
 * Writes `record` to `localStorage`, surfacing storage being blocked or
 * over quota gracefully (a result, never a thrown exception) rather than
 * letting a `DOMException` propagate. `record`'s type already limits the
 * write to SI-2's allowlisted fields — there is no way to construct a
 * `CalibrationStorageRecord` carrying anything else. @see US-047
 */
export function writeCalibrationResult(
  record: CalibrationStorageRecord,
): WriteCalibrationResultOutcome {
  try {
    localStorage.setItem(CALIBRATION_STORAGE_KEY, JSON.stringify(record));
    return { ok: true };
  } catch {
    return { ok: false, code: ERR_STORAGE_UNAVAILABLE };
  }
}

const ECC_LEVELS: readonly CalibrationEccLevel[] = ["L", "M", "Q", "H"];
const PRESET_LABELS: readonly CalibrationRecommendedPresetLabel[] = [
  "Reliable",
  "Balanced",
  "Fast",
  "Aggressive",
  "Custom",
];

/** Validates untrusted parsed JSON against SI-2's schema before it is
 * trusted as a `CalibrationStorageRecord` — the read-side counterpart to
 * `writeCalibrationResult`'s type-enforced write, mirroring
 * `core/protocol`'s "build vs. validate untrusted input" split. */
function isCalibrationStorageRecord(
  value: unknown,
): value is CalibrationStorageRecord {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate["v"] === "number" &&
    Number.isInteger(candidate["v"]) &&
    (candidate["v"] as number) >= 1 &&
    typeof candidate["timestamp"] === "number" &&
    Number.isInteger(candidate["timestamp"]) &&
    (candidate["deviceLabel"] === undefined ||
      typeof candidate["deviceLabel"] === "string") &&
    candidate["format"] === "QR" &&
    typeof candidate["frameRate"] === "number" &&
    Number.isInteger(candidate["frameRate"]) &&
    (candidate["frameRate"] as number) >= 1 &&
    (candidate["frameRate"] as number) <= 30 &&
    ECC_LEVELS.includes(candidate["eccLevel"] as CalibrationEccLevel) &&
    typeof candidate["symbolDensity"] === "number" &&
    Number.isInteger(candidate["symbolDensity"]) &&
    (candidate["symbolDensity"] as number) >= 1 &&
    (candidate["symbolDensity"] as number) <= 40 &&
    typeof candidate["measuredDecodeRate"] === "number" &&
    (candidate["measuredDecodeRate"] as number) >= 0 &&
    (candidate["measuredDecodeRate"] as number) <= 1 &&
    typeof candidate["estimatedThroughputBps"] === "number" &&
    (candidate["estimatedThroughputBps"] as number) >= 0 &&
    PRESET_LABELS.includes(
      candidate["recommendedPreset"] as CalibrationRecommendedPresetLabel,
    )
  );
}

export type ReadCalibrationResultOutcome =
  | { readonly status: "valid"; readonly record: CalibrationStorageRecord }
  | { readonly status: "expired" }
  | { readonly status: "none" };

/**
 * Reads the stored calibration result and checks it against
 * `currentProtocolVersion`. A missing key, malformed JSON, or a value
 * failing schema validation are all treated the same way — `"none"`,
 * deleting the key if one was present (SI-2's "Parse Exception" rule: the
 * app behaves as if no result exists, UC-09 BR-001). A value whose stored
 * `v` no longer matches `currentProtocolVersion` is `"expired"`; the key is
 * deleted so it is never read as valid again (`C-10`, SI-2 rule 3).
 * @see US-048
 */
export function readCalibrationResult(
  currentProtocolVersion: number,
): ReadCalibrationResultOutcome {
  let raw: string | null;
  try {
    raw = localStorage.getItem(CALIBRATION_STORAGE_KEY);
  } catch {
    return { status: "none" };
  }
  if (raw === null) {
    return { status: "none" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    localStorage.removeItem(CALIBRATION_STORAGE_KEY);
    return { status: "none" };
  }

  if (!isCalibrationStorageRecord(parsed)) {
    localStorage.removeItem(CALIBRATION_STORAGE_KEY);
    return { status: "none" };
  }

  if (parsed.v !== currentProtocolVersion) {
    localStorage.removeItem(CALIBRATION_STORAGE_KEY);
    return { status: "expired" };
  }

  return { status: "valid", record: parsed };
}
