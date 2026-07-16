import { describe, expect, it } from "vitest";
import type {
  CalibrationRecommendation,
  ConfigurationMeasurement,
} from "./measurement";
import { toStorageRecord } from "./storage";

// US-047
describe("toStorageRecord", () => {
  const measurement: ConfigurationMeasurement = {
    configuration: {
      presetName: "Balanced",
      densityLevel: 25,
      eccLevel: "Q",
      frameRate: 5,
    },
    framesExpected: 3,
    framesDecoded: 3,
    measuredDecodeRate: 1,
    theoreticalThroughputBps: 1000,
  };

  it("maps a preset recommendation to a record naming the preset", () => {
    const recommendation: CalibrationRecommendation = {
      kind: "preset",
      presetName: "Balanced",
      measurement,
    };

    const record = toStorageRecord(recommendation, {
      protocolVersion: 1,
      now: () => 1_720_000_000_000,
    });

    expect(record).toEqual({
      v: 1,
      timestamp: 1_720_000_000_000,
      format: "QR",
      frameRate: 5,
      eccLevel: "Q",
      symbolDensity: 25,
      measuredDecodeRate: 1,
      estimatedThroughputBps: 1000,
      recommendedPreset: "Balanced",
    });
  });

  it("maps a settings-tuple recommendation to a record labelled Custom", () => {
    const recommendation: CalibrationRecommendation = {
      kind: "settings",
      measurement: {
        ...measurement,
        configuration: { ...measurement.configuration, presetName: null },
      },
    };

    const record = toStorageRecord(recommendation, {
      protocolVersion: 1,
      now: () => 1_720_000_000_000,
    });

    expect(record?.recommendedPreset).toBe("Custom");
  });

  it("includes deviceLabel only when given", () => {
    const recommendation: CalibrationRecommendation = {
      kind: "preset",
      presetName: "Balanced",
      measurement,
    };

    const withoutLabel = toStorageRecord(recommendation, {
      protocolVersion: 1,
    });
    expect(withoutLabel).not.toHaveProperty("deviceLabel");

    const withLabel = toStorageRecord(recommendation, {
      protocolVersion: 1,
      deviceLabel: "Pixel 7",
    });
    expect(withLabel?.deviceLabel).toBe("Pixel 7");
  });

  it("returns null for a none-reliable recommendation", () => {
    expect(
      toStorageRecord({ kind: "none-reliable" }, { protocolVersion: 1 }),
    ).toBeNull();
  });
});
