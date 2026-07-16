// Calibration measurement and recommendation (see arc42
// 05_building_block_view.adoc — Calibration; supplementary-entity-model.adoc
// CalibrationRun/CalibrationResult; supplementary-state-machines.adoc
// CalibrationRun state machine). Bins decoded training frames (US-045) by
// configuration and, once the sweep finishes, recommends the fastest
// reliable configuration — display-only, never applied automatically
// (UC-08 BR-005). @see US-046

import { decodeTrainingFrame } from "../core/calibration/training-frame";
import { maxOpticalPayloadCapacity } from "../core/codec/qr";
import type { PresetName } from "../sender/settings";
import {
  buildCalibrationSweep,
  FRAMES_PER_CONFIGURATION,
  type CalibrationConfiguration,
} from "./sweep";

/**
 * Reliability threshold a configuration's measured decode rate must reach
 * to be recommendable at all. Not specified numerically anywhere in the
 * spec (PRD/UC-08 only say "a reliable decode rate") — 90% is a reasonable,
 * documented choice: high enough that an occasional missed frame does not
 * make a genuinely workable configuration look unreliable, low enough that
 * a configuration dropping 1 in 10 frames is correctly rejected. @see
 * US-046, US-049
 */
export const RELIABLE_DECODE_RATE_THRESHOLD = 0.9;

/** Result code shown when a completed sweep found no configuration meeting
 * `RELIABLE_DECODE_RATE_THRESHOLD` under current conditions. @see US-049 */
export const ERR_NO_RELIABLE_CONFIG = "ERR_NO_RELIABLE_CONFIG";

/** Guidance shown alongside `ERR_NO_RELIABLE_CONFIG` (UC-08 extension 4a's
 * wording: "suggests improving lighting or distance"). @see US-049 */
export const NO_RELIABLE_CONFIG_GUIDANCE =
  "No configuration was reliable under current conditions. Try improving lighting, moving closer, or holding the camera steadier, then run calibration again.";

/** One swept configuration's measured results. */
export interface ConfigurationMeasurement {
  readonly configuration: CalibrationConfiguration;
  readonly framesExpected: number;
  readonly framesDecoded: number;
  /** Correct-decode rate (success percentage), in `[0, 1]`. */
  readonly measuredDecodeRate: number;
  /** Theoretical maximum goodput this configuration could sustain if every
   * frame decoded: `maxOpticalPayloadCapacity(density, ecc) * frameRate`, in
   * bytes per second. Independent of the measured decode rate — it is the
   * ceiling the configuration is capable of, used to rank the reliable
   * configurations by how fast they could actually transfer. */
  readonly theoreticalThroughputBps: number;
}

export type CalibrationRecommendation =
  | {
      readonly kind: "preset";
      readonly presetName: PresetName;
      readonly measurement: ConfigurationMeasurement;
    }
  | {
      readonly kind: "settings";
      readonly measurement: ConfigurationMeasurement;
    }
  | {
      readonly kind: "none-reliable";
    };

export interface CalibrationOutcome {
  readonly recommendation: CalibrationRecommendation;
  /** Every swept configuration, sorted by descending theoretical maximum
   * transfer rate — the optional detailed table of alternatives (UC-08
   * BR-003). */
  readonly alternatives: readonly ConfigurationMeasurement[];
}

export type CalibrationRunStatus =
  "idle" | "sweeping" | "completed" | "no-reliable-setting";

export interface CalibrationRunSnapshot {
  readonly status: CalibrationRunStatus;
  readonly measurements: readonly ConfigurationMeasurement[];
  readonly outcome: CalibrationOutcome | null;
}

export type CalibrationRunListener = (state: CalibrationRunSnapshot) => void;

export interface CalibrationRun {
  getState(): CalibrationRunSnapshot;
  subscribe(listener: CalibrationRunListener): () => void;
  /** Starts (or restarts) a sweep, discarding any prior measurements. */
  start(): void;
  /** Feeds one decoded barcode string. Ignored outside `"sweeping"`, and
   * silently discarded (like a corrupt protocol frame) if it fails to
   * decode as a training frame or its `configIndex` is out of range. */
  feedFrame(text: string): void;
  /** Ends the sweep, computing the recommendation from measurements so far.
   * Transitions to `"completed"` or `"no-reliable-setting"`. */
  finish(): void;
  /** Cancels a sweep in progress, discarding partial results — no
   * recommendation is ever produced from a cancelled sweep (UC-08 minimal
   * guarantee). Returns to `"idle"`. */
  cancel(): void;
}

function computeMeasurement(
  configuration: CalibrationConfiguration,
  framesDecoded: number,
): ConfigurationMeasurement {
  const measuredDecodeRate = framesDecoded / FRAMES_PER_CONFIGURATION;
  const capacity = maxOpticalPayloadCapacity(
    configuration.densityLevel,
    configuration.eccLevel,
  );
  const theoreticalThroughputBps = Math.round(
    capacity * configuration.frameRate,
  );
  return {
    configuration,
    framesExpected: FRAMES_PER_CONFIGURATION,
    framesDecoded,
    measuredDecodeRate,
    theoreticalThroughputBps,
  };
}

function computeOutcome(
  measurements: readonly ConfigurationMeasurement[],
): CalibrationOutcome {
  const alternatives = [...measurements].sort(
    (a, b) => b.theoreticalThroughputBps - a.theoreticalThroughputBps,
  );

  const reliable = alternatives.filter(
    (m) => m.measuredDecodeRate >= RELIABLE_DECODE_RATE_THRESHOLD,
  );

  if (reliable.length === 0) {
    return { recommendation: { kind: "none-reliable" }, alternatives };
  }

  // Alternatives are already ordered by descending theoretical transfer
  // rate, so the first reliable one is the most-reliable-yet-fastest
  // recommendation (UC-08): the highest transfer rate among the
  // configurations that met the reliability threshold.
  const best = reliable[0] as ConfigurationMeasurement;
  const recommendation: CalibrationRecommendation =
    best.configuration.presetName !== null
      ? {
          kind: "preset",
          presetName: best.configuration.presetName,
          measurement: best,
        }
      : { kind: "settings", measurement: best };

  return { recommendation, alternatives };
}

/** Creates a fresh calibration run, in the `"idle"` state. @see US-046 */
export function createCalibrationRun(): CalibrationRun {
  const sweep = buildCalibrationSweep();
  let state: CalibrationRunSnapshot = {
    status: "idle",
    measurements: [],
    outcome: null,
  };
  let seenFrameIndices: Set<number>[] = [];
  const listeners = new Set<CalibrationRunListener>();

  const notify = (): void => {
    for (const listener of listeners) {
      listener(state);
    }
  };

  return {
    getState() {
      return state;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    start() {
      seenFrameIndices = sweep.map(() => new Set<number>());
      state = {
        status: "sweeping",
        measurements: sweep.map((configuration) =>
          computeMeasurement(configuration, 0),
        ),
        outcome: null,
      };
      notify();
    },
    feedFrame(text) {
      if (state.status !== "sweeping") {
        return;
      }
      const frame = decodeTrainingFrame(text);
      if (!frame || frame.configIndex >= sweep.length) {
        return;
      }
      const seen = seenFrameIndices[frame.configIndex] as Set<number>;
      seen.add(frame.frameIndex);
      const measurements = sweep.map((configuration, index) =>
        computeMeasurement(
          configuration,
          (seenFrameIndices[index] as Set<number>).size,
        ),
      );
      state = { ...state, measurements };
      notify();
    },
    finish() {
      if (state.status !== "sweeping") {
        return;
      }
      const outcome = computeOutcome(state.measurements);
      state = {
        status:
          outcome.recommendation.kind === "none-reliable"
            ? "no-reliable-setting"
            : "completed",
        measurements: state.measurements,
        outcome,
      };
      notify();
    },
    cancel() {
      if (state.status !== "sweeping") {
        return;
      }
      state = { status: "idle", measurements: [], outcome: null };
      notify();
    },
  };
}
