import { describe, expect, it } from "vitest";
import { encodeTrainingFrame } from "../core/calibration/training-frame";
import {
  createCalibrationRun,
  ERR_NO_RELIABLE_CONFIG,
  NO_RELIABLE_CONFIG_GUIDANCE,
  RELIABLE_DECODE_RATE_THRESHOLD,
} from "./measurement";
import { buildCalibrationSweep, FRAMES_PER_CONFIGURATION } from "./sweep";

// US-046
describe("createCalibrationRun", () => {
  it("starts idle with no measurements or outcome", () => {
    const run = createCalibrationRun();
    expect(run.getState()).toEqual({
      status: "idle",
      measurements: [],
      outcome: null,
    });
  });

  it("bins fed frames by configuration and tracks decode rate live", () => {
    const run = createCalibrationRun();
    run.start();
    const sweep = buildCalibrationSweep();
    expect(run.getState().measurements).toHaveLength(sweep.length);
    expect(
      run.getState().measurements.every((m) => m.framesDecoded === 0),
    ).toBe(true);

    const config0 = sweep[0] as (typeof sweep)[number];
    run.feedFrame(
      encodeTrainingFrame({
        configIndex: 0,
        frameIndex: 0,
        totalFrames: FRAMES_PER_CONFIGURATION,
        frameRate: config0.frameRate,
        eccLevel: config0.eccLevel,
        densityLevel: config0.densityLevel,
      }),
    );

    const measurement = run.getState().measurements[0];
    expect(measurement?.framesDecoded).toBe(1);
    expect(measurement?.measuredDecodeRate).toBeCloseTo(
      1 / FRAMES_PER_CONFIGURATION,
    );
  });

  it("ignores corrupt or malformed decoded text without throwing", () => {
    const run = createCalibrationRun();
    run.start();
    expect(() => run.feedFrame("not a training frame")).not.toThrow();
    expect(
      run.getState().measurements.every((m) => m.framesDecoded === 0),
    ).toBe(true);
  });

  it("deduplicates repeated reads of the same frame index", () => {
    const run = createCalibrationRun();
    run.start();
    const sweep = buildCalibrationSweep();
    const config0 = sweep[0] as (typeof sweep)[number];
    const text = encodeTrainingFrame({
      configIndex: 0,
      frameIndex: 0,
      totalFrames: FRAMES_PER_CONFIGURATION,
      frameRate: config0.frameRate,
      eccLevel: config0.eccLevel,
      densityLevel: config0.densityLevel,
    });
    run.feedFrame(text);
    run.feedFrame(text);
    expect(run.getState().measurements[0]?.framesDecoded).toBe(1);
  });

  it("recommends the fastest reliable configuration by preset name when it matches one", () => {
    const run = createCalibrationRun();
    run.start();
    const sweep = buildCalibrationSweep();

    // Feed every frame for every configuration: perfect decode rate
    // everywhere. The fastest (highest-throughput) configuration wins.
    sweep.forEach((config, configIndex) => {
      for (
        let frameIndex = 0;
        frameIndex < FRAMES_PER_CONFIGURATION;
        frameIndex++
      ) {
        run.feedFrame(
          encodeTrainingFrame({
            configIndex,
            frameIndex,
            totalFrames: FRAMES_PER_CONFIGURATION,
            frameRate: config.frameRate,
            eccLevel: config.eccLevel,
            densityLevel: config.densityLevel,
          }),
        );
      }
    });

    run.finish();
    const { status, outcome } = run.getState();
    expect(status).toBe("completed");
    expect(outcome).not.toBeNull();
    expect(outcome?.recommendation.kind).not.toBe("none-reliable");
    expect(outcome?.alternatives).toHaveLength(sweep.length);
    // Alternatives are sorted by descending theoretical transfer rate.
    const throughputs =
      outcome?.alternatives.map((m) => m.theoreticalThroughputBps) ?? [];
    expect([...throughputs].sort((a, b) => b - a)).toEqual(throughputs);
  });

  it("recommends an explicit settings tuple when the fastest reliable configuration matches no preset", () => {
    const run = createCalibrationRun();
    run.start();
    const sweep = buildCalibrationSweep();

    // Only feed frames for a non-preset variant configuration (presetName
    // null) — it's the only reliable one.
    const variantIndex = sweep.findIndex((c) => c.presetName === null);
    const variant = sweep[variantIndex] as (typeof sweep)[number];
    for (
      let frameIndex = 0;
      frameIndex < FRAMES_PER_CONFIGURATION;
      frameIndex++
    ) {
      run.feedFrame(
        encodeTrainingFrame({
          configIndex: variantIndex,
          frameIndex,
          totalFrames: FRAMES_PER_CONFIGURATION,
          frameRate: variant.frameRate,
          eccLevel: variant.eccLevel,
          densityLevel: variant.densityLevel,
        }),
      );
    }

    run.finish();
    expect(run.getState().outcome?.recommendation.kind).toBe("settings");
  });

  it("reports no-reliable-setting when nothing meets the threshold", () => {
    const run = createCalibrationRun();
    run.start();
    // No frames fed at all: every configuration decodes at 0%, well under
    // RELIABLE_DECODE_RATE_THRESHOLD.
    expect(RELIABLE_DECODE_RATE_THRESHOLD).toBeGreaterThan(0);
    run.finish();
    expect(run.getState().status).toBe("no-reliable-setting");
    expect(run.getState().outcome?.recommendation).toEqual({
      kind: "none-reliable",
    });
  });

  // US-049: even a mix of some (but insufficiently reliable) decodes across
  // every configuration must still report no reliable configuration, with
  // guidance to improve lighting, distance, or steadiness — not silently
  // fall back to whichever configuration decoded best.
  it("reports ERR_NO_RELIABLE_CONFIG with improvement guidance when every configuration falls short of the threshold", () => {
    const run = createCalibrationRun();
    run.start();
    const sweep = buildCalibrationSweep();

    // Feed just one frame per configuration — 1/3 decode rate, well under
    // the 90% reliability threshold for every configuration.
    sweep.forEach((config, configIndex) => {
      run.feedFrame(
        encodeTrainingFrame({
          configIndex,
          frameIndex: 0,
          totalFrames: FRAMES_PER_CONFIGURATION,
          frameRate: config.frameRate,
          eccLevel: config.eccLevel,
          densityLevel: config.densityLevel,
        }),
      );
    });

    run.finish();
    expect(run.getState().status).toBe("no-reliable-setting");
    expect(run.getState().outcome?.recommendation).toEqual({
      kind: "none-reliable",
    });
    expect(ERR_NO_RELIABLE_CONFIG).toBe("ERR_NO_RELIABLE_CONFIG");
    expect(NO_RELIABLE_CONFIG_GUIDANCE).toMatch(/lighting|distance|steadier/);
  });

  it("never produces a recommendation from a cancelled sweep", () => {
    const run = createCalibrationRun();
    run.start();
    run.feedFrame(
      encodeTrainingFrame({
        configIndex: 0,
        frameIndex: 0,
        totalFrames: FRAMES_PER_CONFIGURATION,
        frameRate: 5,
        eccLevel: "Q",
        densityLevel: 25,
      }),
    );
    run.cancel();
    expect(run.getState()).toEqual({
      status: "idle",
      measurements: [],
      outcome: null,
    });
  });

  it("ignores feedFrame calls outside the sweeping status", () => {
    const run = createCalibrationRun();
    // Idle: feeding does nothing (no sweep in progress).
    run.feedFrame(
      encodeTrainingFrame({
        configIndex: 0,
        frameIndex: 0,
        totalFrames: FRAMES_PER_CONFIGURATION,
        frameRate: 5,
        eccLevel: "Q",
        densityLevel: 25,
      }),
    );
    expect(run.getState().status).toBe("idle");
  });
});
