import { describe, expect, it } from "vitest";
import { deriveChunkSize, type SenderSettingsParameters } from "./settings";
import {
  createReceiverMayBeDoneTracker,
  estimateTransferSeconds,
  RECEIVER_MAY_BE_DONE_OVERRUN_FACTOR,
} from "./estimate";

// US-026: Signal that the receiver may be done.
const settings: SenderSettingsParameters = {
  barcodeFormat: "QR",
  frameRate: 5,
  eccLevel: "Q",
  densityLevel: 10,
  headerRepeatInterval: 3,
  redundancyTarget: 0.25,
};

describe("estimateTransferSeconds", () => {
  it("derives seconds from source symbols, redundancy, interleaved headers, and frame rate", () => {
    const chunkSize = deriveChunkSize(settings.densityLevel, settings.eccLevel);
    const payloadByteSize = chunkSize * 4; // exactly 4 source symbols

    const sourceSymbols = 4;
    const symbolsNeeded = Math.ceil(
      sourceSymbols * (1 + settings.redundancyTarget),
    );
    const headerFrames = Math.ceil(
      symbolsNeeded / settings.headerRepeatInterval,
    );
    const expectedSeconds = (symbolsNeeded + headerFrames) / settings.frameRate;

    expect(estimateTransferSeconds(payloadByteSize, settings)).toBeCloseTo(
      expectedSeconds,
    );
  });

  it("never estimates less than one source symbol's worth of time, even for a tiny payload", () => {
    const seconds = estimateTransferSeconds(1, settings);

    expect(seconds).toBeGreaterThan(0);
  });

  it("scales up with a larger payload", () => {
    const chunkSize = deriveChunkSize(settings.densityLevel, settings.eccLevel);

    const small = estimateTransferSeconds(chunkSize, settings);
    const large = estimateTransferSeconds(chunkSize * 10, settings);

    expect(large).toBeGreaterThan(small);
  });
});

describe("createReceiverMayBeDoneTracker", () => {
  it("does not show the hint before the overrun threshold", () => {
    let time = 0;
    const tracker = createReceiverMayBeDoneTracker(10, () => time);

    time = 10 * RECEIVER_MAY_BE_DONE_OVERRUN_FACTOR * 1000 - 1;

    expect(tracker.update()).toBe(false);
  });

  it("shows the hint once about 20% past the estimated finish time has elapsed", () => {
    let time = 0;
    const tracker = createReceiverMayBeDoneTracker(10, () => time);

    time = 10 * RECEIVER_MAY_BE_DONE_OVERRUN_FACTOR * 1000;

    expect(tracker.update()).toBe(true);
  });

  it("keeps reporting the hint as due once shown, even if checked again later", () => {
    let time = 0;
    const tracker = createReceiverMayBeDoneTracker(10, () => time);

    time = 10 * RECEIVER_MAY_BE_DONE_OVERRUN_FACTOR * 1000;
    expect(tracker.update()).toBe(true);

    time += 60_000;
    expect(tracker.update()).toBe(true);
  });

  it("starts its own clock at construction time, not at the first update()", () => {
    let time = 1_000;
    const tracker = createReceiverMayBeDoneTracker(10, () => time);

    time = 1_000 + 10 * RECEIVER_MAY_BE_DONE_OVERRUN_FACTOR * 1000;

    expect(tracker.update()).toBe(true);
  });
});
