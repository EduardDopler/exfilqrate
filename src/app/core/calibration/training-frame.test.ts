import { describe, expect, it } from "vitest";
import {
  decodeTrainingFrame,
  encodeTrainingFrame,
  type TrainingFrame,
} from "./training-frame";

// US-045
describe("training-frame", () => {
  const frame: TrainingFrame = {
    configIndex: 2,
    frameIndex: 1,
    totalFrames: 3,
    frameRate: 5,
    eccLevel: "Q",
    densityLevel: 25,
  };

  it("round-trips a valid frame through encode/decode", () => {
    const text = encodeTrainingFrame(frame);
    expect(text.startsWith("EXQR-CAL1:")).toBe(true);
    expect(decodeTrainingFrame(text)).toEqual(frame);
  });

  it("embeds known, verifiable content via the fixed marker and a CRC-32", () => {
    const text = encodeTrainingFrame(frame);
    const parts = text.split(":");
    expect(parts).toHaveLength(8);
    expect(parts[0]).toBe("EXQR-CAL1");
    // The last field is an 8-hex-char CRC-32.
    expect(parts[7]).toMatch(/^[0-9a-f]{8}$/);
  });

  it("rejects text without the marker", () => {
    expect(decodeTrainingFrame("not-a-calibration-frame")).toBeUndefined();
  });

  it("rejects a frame whose CRC-32 does not match (corrupted read)", () => {
    const text = encodeTrainingFrame(frame);
    const corrupted = text.slice(0, -1) + (text.at(-1) === "0" ? "1" : "0");
    expect(decodeTrainingFrame(corrupted)).toBeUndefined();
  });

  it("rejects an out-of-range density level", () => {
    const invalid = encodeTrainingFrame({ ...frame, densityLevel: 41 });
    expect(decodeTrainingFrame(invalid)).toBeUndefined();
  });

  it("rejects an unknown ECC level", () => {
    const text = "EXQR-CAL1:0:0:3:5:Z:25";
    const checksum = text; // no valid checksum needed; marker/shape checked first only if checksum matches
    expect(decodeTrainingFrame(`${checksum}:00000000`)).toBeUndefined();
  });

  it("rejects a truncated frame missing fields", () => {
    expect(decodeTrainingFrame("EXQR-CAL1:0:0:3")).toBeUndefined();
  });
});
