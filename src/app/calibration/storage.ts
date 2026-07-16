// Maps a calibration recommendation (US-046) to the storage record SI-2
// defines (`core/storage`) — kept out of `core/storage` itself so that
// module stays mode-agnostic (it only knows the JSON shape and the
// localStorage key); this mapping needs calibration-domain types
// (`CalibrationRecommendation`, `sender/settings`'s `PresetName`). @see
// US-047

import type {
  CalibrationRecommendedPresetLabel,
  CalibrationStorageRecord,
} from "../core/storage";
import type { CalibrationRecommendation } from "./measurement";

export interface ToStorageRecordOptions {
  readonly protocolVersion: number;
  readonly deviceLabel?: string;
  /** Overridable for deterministic tests; defaults to `Date.now()`. */
  readonly now?: () => number;
}

/**
 * Builds the `CalibrationStorageRecord` for a completed sweep's
 * recommendation, or `null` when nothing reliable was found — matching the
 * entity model's "a `CalibrationRun` produces zero or one `CalibrationResult`
 * (only on completion)" relationship: there is nothing to store from a
 * `"none-reliable"` outcome. @see US-047
 */
export function toStorageRecord(
  recommendation: CalibrationRecommendation,
  options: ToStorageRecordOptions,
): CalibrationStorageRecord | null {
  if (recommendation.kind === "none-reliable") {
    return null;
  }

  const { measurement } = recommendation;
  const recommendedPreset: CalibrationRecommendedPresetLabel =
    recommendation.kind === "preset" ? recommendation.presetName : "Custom";
  const now = options.now ?? Date.now;

  const record: CalibrationStorageRecord = {
    v: options.protocolVersion,
    timestamp: now(),
    format: "QR",
    frameRate: measurement.configuration.frameRate,
    eccLevel: measurement.configuration.eccLevel,
    symbolDensity: measurement.configuration.densityLevel,
    measuredDecodeRate: measurement.measuredDecodeRate,
    estimatedThroughputBps: measurement.theoreticalThroughputBps,
    recommendedPreset,
    ...(options.deviceLabel !== undefined
      ? { deviceLabel: options.deviceLabel }
      : {}),
  };

  return record;
}
