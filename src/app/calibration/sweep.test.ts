import { describe, expect, it } from "vitest";
import {
  buildCalibrationSweep,
  buildTrainingSequence,
  estimateSweepDurationSeconds,
  FRAMES_PER_CONFIGURATION,
} from "./sweep";

// US-045
describe("buildCalibrationSweep", () => {
  it("covers all four presets by name", () => {
    const sweep = buildCalibrationSweep();
    const presetNames = sweep
      .map((config) => config.presetName)
      .filter((name): name is NonNullable<typeof name> => name !== null);
    expect(presetNames).toEqual(["Reliable", "Balanced", "Fast", "Aggressive"]);
  });

  it("only ever sweeps QR (no barcodeFormat field lets anything else in)", () => {
    // CalibrationConfiguration has no format field at all — QR is the only
    // format this module knows how to sweep, per US-045's BR-001.
    const sweep = buildCalibrationSweep();
    expect(sweep.every((c) => typeof c.densityLevel === "number")).toBe(true);
  });

  it("adds custom configurations spanning a broad range of all three axes", () => {
    const sweep = buildCalibrationSweep();
    const custom = sweep.filter((c) => c.presetName === null);
    // The custom set deliberately varies density, ECC, and frame rate
    // together rather than one axis at a time.
    expect(custom).toEqual([
      { presetName: null, densityLevel: 12, eccLevel: "L", frameRate: 1 },
      { presetName: null, densityLevel: 12, eccLevel: "L", frameRate: 6 },
      { presetName: null, densityLevel: 17, eccLevel: "Q", frameRate: 2 },
      { presetName: null, densityLevel: 17, eccLevel: "Q", frameRate: 6 },
      { presetName: null, densityLevel: 20, eccLevel: "M", frameRate: 2 },
      { presetName: null, densityLevel: 20, eccLevel: "Q", frameRate: 2 },
      { presetName: null, densityLevel: 20, eccLevel: "Q", frameRate: 7 },
    ]);
  });

  it("spans multiple densities, ECC levels, and frame rates across the custom set", () => {
    const sweep = buildCalibrationSweep();
    const custom = sweep.filter((c) => c.presetName === null);
    expect(new Set(custom.map((c) => c.densityLevel)).size).toBeGreaterThan(1);
    expect(new Set(custom.map((c) => c.eccLevel)).size).toBeGreaterThan(1);
    expect(new Set(custom.map((c) => c.frameRate)).size).toBeGreaterThan(1);
  });

  it("is deterministic across calls", () => {
    expect(buildCalibrationSweep()).toEqual(buildCalibrationSweep());
  });
});

describe("buildTrainingSequence", () => {
  it("expands each configuration into FRAMES_PER_CONFIGURATION frames", () => {
    const sweep = buildCalibrationSweep();
    const sequence = buildTrainingSequence(sweep);
    expect(sequence).toHaveLength(sweep.length * FRAMES_PER_CONFIGURATION);
  });

  it("numbers frames 0..N-1 within each configuration block, carrying its density/ECC/frame rate", () => {
    const sweep = [
      {
        presetName: null,
        densityLevel: 10,
        eccLevel: "L" as const,
        frameRate: 5,
      },
      {
        presetName: null,
        densityLevel: 20,
        eccLevel: "H" as const,
        frameRate: 2,
      },
    ];
    const sequence = buildTrainingSequence(sweep, 2);
    expect(sequence).toEqual([
      {
        configIndex: 0,
        frameIndex: 0,
        totalFrames: 2,
        frameRate: 5,
        eccLevel: "L",
        densityLevel: 10,
      },
      {
        configIndex: 0,
        frameIndex: 1,
        totalFrames: 2,
        frameRate: 5,
        eccLevel: "L",
        densityLevel: 10,
      },
      {
        configIndex: 1,
        frameIndex: 0,
        totalFrames: 2,
        frameRate: 2,
        eccLevel: "H",
        densityLevel: 20,
      },
      {
        configIndex: 1,
        frameIndex: 1,
        totalFrames: 2,
        frameRate: 2,
        eccLevel: "H",
        densityLevel: 20,
      },
    ]);
  });
});

// US-045: the sender loops the training sequence forever (no back-channel
// tells it when a receiver started watching), so a receiver must know how
// long one full lap takes to be sure it has seen every configuration.
describe("estimateSweepDurationSeconds", () => {
  it("sums each configuration's frame count over its frame rate", () => {
    const sweep = [
      {
        presetName: null,
        densityLevel: 10,
        eccLevel: "L" as const,
        frameRate: 5,
      },
      {
        presetName: null,
        densityLevel: 20,
        eccLevel: "H" as const,
        frameRate: 2,
      },
    ];
    // 3 frames / 5 fps + 3 frames / 2 fps = 0.6 + 1.5 = 2.1s.
    expect(estimateSweepDurationSeconds(sweep, 3)).toBeCloseTo(2.1);
  });

  it("is a small, finite, positive number for the real sweep", () => {
    const seconds = estimateSweepDurationSeconds();
    expect(seconds).toBeGreaterThan(0);
    expect(seconds).toBeLessThan(30);
  });
});
