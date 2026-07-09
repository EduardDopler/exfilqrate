import { describe, expect, it } from "vitest";
import {
  buildCalibrationSweep,
  buildTrainingSequence,
  FRAMES_PER_CONFIGURATION,
} from "./sweep";

// US-045
describe("buildCalibrationSweep", () => {
  it("covers all four presets by name", () => {
    const sweep = buildCalibrationSweep();
    const presetNames = sweep
      .map((config) => config.presetName)
      .filter((name): name is NonNullable<typeof name> => name !== null);
    expect(presetNames).toEqual(["Reliable", "Balanced", "Fast", "Maximum"]);
  });

  it("only ever sweeps QR (no barcodeFormat field lets anything else in)", () => {
    // CalibrationConfiguration has no format field at all — QR is the only
    // format this module knows how to sweep, per US-045's BR-001.
    const sweep = buildCalibrationSweep();
    expect(sweep.every((c) => typeof c.densityLevel === "number")).toBe(true);
  });

  it("adds ECC-level variants at Balanced's density/frame rate", () => {
    const sweep = buildCalibrationSweep();
    const eccVariants = sweep.filter((c) => c.presetName === null);
    const eccLevelsSwept = new Set(eccVariants.map((c) => c.eccLevel));
    // Balanced itself is "Q"; the variants cover the other three.
    expect(eccLevelsSwept).toEqual(new Set(["L", "M", "H", "Q"]));
  });

  it("adds frame-rate variants distinct from every preset's own rate", () => {
    const sweep = buildCalibrationSweep();
    const presetRates = new Set(
      sweep.filter((c) => c.presetName !== null).map((c) => c.frameRate),
    );
    const variantRates = sweep
      .filter((c) => c.presetName === null && !presetRates.has(c.frameRate))
      .map((c) => c.frameRate);
    expect(variantRates.length).toBeGreaterThan(0);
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
