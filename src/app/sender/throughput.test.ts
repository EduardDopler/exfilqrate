// @see US-064
import { describe, expect, it } from "vitest";
import { deriveChunkSize, type SenderSettingsParameters } from "./settings";
import { offeredByteRate } from "./throughput";

const settings: SenderSettingsParameters = {
  barcodeFormat: "QR",
  frameRate: 5,
  eccLevel: "Q",
  densityLevel: 10,
  headerRepeatInterval: 3,
  redundancyTarget: 0.25,
};

describe("offeredByteRate", () => {
  it("multiplies frame rate by the derived chunk size", () => {
    const chunkSize = deriveChunkSize(settings.densityLevel, settings.eccLevel);

    expect(offeredByteRate(settings)).toBe(settings.frameRate * chunkSize);
  });

  it("scales with frame rate", () => {
    const slower = offeredByteRate(settings);
    const faster = offeredByteRate({ ...settings, frameRate: 10 });

    expect(faster).toBe(slower * 2);
  });
});
