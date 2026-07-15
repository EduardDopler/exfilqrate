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

const ECC_LEVELS: readonly EccLevel[] = ["L", "M", "Q", "H"];

/** Extra frame rates (fps) swept independently of any preset, at Balanced's
 * density/ECC, so the frame-rate axis is exercised on its own. Chosen to
 * avoid duplicating a rate any preset already uses (3/4/5/6). */
const EXTRA_FRAME_RATES: readonly number[] = [8, 12];

/**
 * Builds the fixed, deterministic calibration sweep: all four presets
 * as-is, plus ECC-level variants and frame-rate variants at Balanced's
 * other dimension held fixed (US-045's "sweep coverage" scenario). Both the
 * sender (which plays this sequence) and the receiver (which measures it,
 * US-046) call this same pure function, so they agree on configuration
 * identity by index alone.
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

  const balanced = PRESET_PARAMETERS.Balanced;

  const eccVariants: CalibrationConfiguration[] = ECC_LEVELS.filter(
    (eccLevel) => eccLevel !== balanced.eccLevel,
  ).map((eccLevel) => ({
    presetName: null,
    densityLevel: balanced.densityLevel,
    eccLevel,
    frameRate: balanced.frameRate,
  }));

  const frameRateVariants: CalibrationConfiguration[] = EXTRA_FRAME_RATES.map(
    (frameRate) => ({
      presetName: null,
      densityLevel: balanced.densityLevel,
      eccLevel: balanced.eccLevel,
      frameRate,
    }),
  );

  return [...presetConfigs, ...eccVariants, ...frameRateVariants];
}

/** Frames sent per swept configuration — enough to distinguish "read none"
 * from "read some" from "read all" without a long fixed sweep. */
export const FRAMES_PER_CONFIGURATION = 3;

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
