// Calibration sweep configuration (see arc42 05_building_block_view.adoc —
// Calibration). New top-level peer of `sender/`/`receiver/`: composes the
// sender-owned preset table with the mode-agnostic training-frame wire
// format into the fixed, deterministic sweep both the sender (player) and
// receiver (measurer) independently compute, with no back-channel. @see
// US-045
//
// Cross-module dependency note: importing `PRESET_PARAMETERS`/`PresetName`
// from `sender/settings` (one-directional — `sender/` never imports back) is
// a deliberate exception to the "sender/receiver never import each other"
// convention. Presets are canonically defined once in `sender/settings.ts`;
// both calibration roles must agree on the exact same tuples to identify
// configurations by index without communicating.

import type {
  TrainingFrame,
  EccLevel,
} from "../core/calibration/training-frame";
import { PRESET_PARAMETERS, type PresetName } from "../sender/settings";

/** One configuration swept during calibration. `presetName` is set when the
 * tuple matches one of the four presets exactly, `null` for the extra
 * ECC/frame-rate variants that exercise those axes independently. */
export interface CalibrationConfiguration {
  readonly presetName: PresetName | null;
  readonly densityLevel: number;
  readonly eccLevel: EccLevel;
  readonly frameRate: number;
}

const PRESET_NAMES: readonly PresetName[] = [
  "Reliable",
  "Balanced",
  "Fast",
  "Aggressive",
];

/**
 * Custom (non-preset) configurations swept alongside the four presets.
 *
 * These deliberately vary all three axes — symbol density, ECC level, and
 * frame rate — *together*, spanning a broad range rather than moving one
 * axis at a time. A receiver may read a high frame rate well on its own but
 * not in combination with a high symbol density, or read a dense code well
 * only at a low frame rate; sweeping one axis in isolation (as the earlier
 * design did, holding Balanced's density/ECC fixed) never exposes those
 * interactions. The set covers the low/medium/high corners of the space so
 * calibration can find the fastest combination a given device and lighting
 * can actually sustain. @see US-045
 */
const CUSTOM_CONFIGURATIONS: readonly Omit<
  CalibrationConfiguration,
  "presetName"
>[] = [
  { densityLevel: 12, eccLevel: "L", frameRate: 1 },
  { densityLevel: 12, eccLevel: "L", frameRate: 6 },
  { densityLevel: 17, eccLevel: "Q", frameRate: 2 },
  { densityLevel: 17, eccLevel: "Q", frameRate: 6 },
  { densityLevel: 20, eccLevel: "M", frameRate: 2 },
  { densityLevel: 20, eccLevel: "Q", frameRate: 2 },
  { densityLevel: 20, eccLevel: "Q", frameRate: 7 },
];

/**
 * Builds the fixed, deterministic calibration sweep: all four presets
 * as-is, plus a broad set of custom density/ECC/frame-rate combinations
 * (US-045's "sweep coverage" scenario). Both the sender (which plays this
 * sequence) and the receiver (which measures it, US-046) call this same
 * pure function, so they agree on configuration identity by index alone.
 */
export function buildCalibrationSweep(): readonly CalibrationConfiguration[] {
  const presetConfigs: CalibrationConfiguration[] = PRESET_NAMES.map(
    (presetName) => {
      const preset = PRESET_PARAMETERS[presetName];
      return {
        presetName,
        densityLevel: preset.densityLevel,
        eccLevel: preset.eccLevel,
        frameRate: preset.frameRate,
      };
    },
  );

  const customConfigs: CalibrationConfiguration[] = CUSTOM_CONFIGURATIONS.map(
    (config) => ({ presetName: null, ...config }),
  );

  return [...presetConfigs, ...customConfigs];
}

/** Frames sent per swept configuration — enough to measure a stable
 * success rate ("read all" vs. "read most" vs. "read few") without a long
 * fixed sweep. */
export const FRAMES_PER_CONFIGURATION = 5;

/**
 * Expands a sweep into the flat, ordered `TrainingFrame` sequence the
 * sender plays, `FRAMES_PER_CONFIGURATION` frames per configuration.
 */
export function buildTrainingSequence(
  sweep: readonly CalibrationConfiguration[] = buildCalibrationSweep(),
  framesPerConfiguration: number = FRAMES_PER_CONFIGURATION,
): readonly TrainingFrame[] {
  const frames: TrainingFrame[] = [];
  sweep.forEach((config, configIndex) => {
    for (
      let frameIndex = 0;
      frameIndex < framesPerConfiguration;
      frameIndex++
    ) {
      frames.push({
        configIndex,
        frameIndex,
        totalFrames: framesPerConfiguration,
        frameRate: config.frameRate,
        eccLevel: config.eccLevel,
        densityLevel: config.densityLevel,
      });
    }
  });
  return frames;
}

/**
 * Estimates how long one full lap of the training sequence takes, in
 * seconds — the minimum time a receiver must keep scanning to have any
 * chance of seeing every configuration at least once. The sender loops the
 * sequence indefinitely (`sender/ui/calibration-panel.ts`) precisely
 * because there is no back-channel telling it when a receiver started
 * watching; this estimate lets the receiver UI tell its operator how long
 * to wait before finishing a sweep. @see US-045, US-046
 */
export function estimateSweepDurationSeconds(
  sweep: readonly CalibrationConfiguration[] = buildCalibrationSweep(),
  framesPerConfiguration: number = FRAMES_PER_CONFIGURATION,
): number {
  return sweep.reduce(
    (total, config) => total + framesPerConfiguration / config.frameRate,
    0,
  );
}
