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
  "Reliable" | "Balanced" | "Fast" | "Maximum" | "Custom";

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
