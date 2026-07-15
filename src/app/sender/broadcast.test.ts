import { describe, expect, it } from "vitest";
import { create as createQrCode } from "qrcode";
import { bytesToBase64 } from "../core/codec/qr";
import { symbolIndicesForSequence } from "../core/codec/erasure";
import { serializeDataFrame, verifyFrameChecksum } from "../core/protocol";
import { createTextPayload } from "./payload";
import {
  deriveChunkSize,
  PRESET_PARAMETERS,
  type SenderSettingsParameters,
} from "./settings";
import { createFrameStream } from "./broadcast";

// US-024: Broadcast the barcode stream.
const settings: SenderSettingsParameters = {
  barcodeFormat: "QR",
  frameRate: 5,
  eccLevel: "Q",
  densityLevel: 10,
  headerRepeatInterval: 3,
  redundancyTarget: 0.25,
};
const chunkSize = deriveChunkSize(settings.densityLevel, settings.eccLevel);

const fields = {
  payload: createTextPayload("a".repeat(40)),
  settings,
  transferId: 123456789,
  hash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
};

describe("createFrameStream", () => {
  it("yields the header frame first, carrying the started transfer's ID and hash", () => {
    const stream = createFrameStream(fields);

    const first = stream.next().value;

    expect(first).toBeDefined();
    expect(first?.t).toBe("H");
    if (first?.t === "H") {
      expect(first.id).toBe(fields.transferId);
      expect(first.h).toBe(fields.hash);
      expect(first.pt).toBe("text");
      expect(first.sz).toBe(fields.payload.byteSize);
      expect(first.symSz).toBe(chunkSize);
      expect(first.sym).toBe(Math.ceil(fields.payload.byteSize / chunkSize));
      expect(first.fps).toBe(settings.frameRate);
      expect(first.ecc).toBe(settings.eccLevel);
    }
  });

  it("repeats the header every headerRepeatInterval data frames", () => {
    const stream = createFrameStream(fields);
    const frames = Array.from(
      { length: 1 + settings.headerRepeatInterval + 1 },
      () => stream.next().value,
    );

    // [header, data, data, data, header]
    expect(frames[0]?.t).toBe("H");
    expect(frames[1]?.t).toBe("D");
    expect(frames[2]?.t).toBe("D");
    expect(frames[3]?.t).toBe("D");
    expect(frames[4]?.t).toBe("H");
  });

  it("yields data frames whose checksum verifies and whose id matches the transfer", () => {
    const stream = createFrameStream(fields);
    stream.next(); // skip the leading header

    const frame = stream.next().value;

    expect(frame?.t).toBe("D");
    if (frame?.t === "D") {
      expect(frame.id).toBe(fields.transferId);
      expect(verifyFrameChecksum(frame)).toBe(true);
      expect(frame.seq).toBe(0);
      expect(frame.d.length).toBeGreaterThan(0);
    }
  });

  it("yields the systematic source symbols first, one per source index in order", () => {
    const stream = createFrameStream(fields);
    stream.next(); // header

    const k = Math.ceil(fields.payload.byteSize / chunkSize);
    const sourceIndices: number[] = [];
    for (let i = 0; i < k; i++) {
      let frame = stream.next().value;
      if (frame?.t === "H") {
        frame = stream.next().value; // skip an interleaved header repeat
      }
      if (frame?.t === "D") {
        sourceIndices.push(...symbolIndicesForSequence(frame.seq, k));
      }
    }

    expect(sourceIndices).toEqual(Array.from({ length: k }, (_, i) => i));
  });

  it("never terminates: many frames can be pulled without the generator completing", () => {
    const stream = createFrameStream(fields);

    let done = false;
    for (let i = 0; i < 500; i++) {
      const result = stream.next();
      done = result.done ?? false;
      expect(done).toBe(false);
    }

    expect(done).toBe(false);
  });

  it("seals every header repeat with a verifiable checksum", () => {
    const stream = createFrameStream(fields);

    for (let i = 0; i < 20; i++) {
      const frame = stream.next().value;
      expect(frame).toBeDefined();
      if (frame) {
        expect(verifyFrameChecksum(frame)).toBe(true);
      }
    }
  });
});

describe("serialized data frames against real preset QR capacity", () => {
  // Regression guard for the capacity bug found while implementing US-024
  // (and re-derived against optical capacity for US-031): every preset's
  // derived chunk size (US-057) is sized so a data frame, *after Base64
  // transport encoding* (US-031), still fits its QR code. Since US-058 the
  // source-symbol index set is no longer carried per frame, so every data
  // frame — systematic or repair — is the same size and fits identically.
  // This renders the frame the exact way `renderQrFrame` does — Base64 the
  // serialized bytes, then a byte-mode segment — so if either the wire
  // layout or the transport encoding grows, the first data frame of every
  // transfer would silently fail to fit and be skipped forever.
  it.each(Object.entries(PRESET_PARAMETERS))(
    "fits a Base64-encoded degree-1 data frame at %s's declared density and ECC level",
    (_name, preset) => {
      const presetChunkSize = deriveChunkSize(
        preset.densityLevel,
        preset.eccLevel,
      );
      const stream = createFrameStream({
        payload: createTextPayload("x".repeat(presetChunkSize)),
        settings: preset,
        transferId: 1,
        hash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      });
      stream.next(); // header
      const dataFrame = stream.next().value;
      expect(dataFrame?.t).toBe("D");
      if (dataFrame?.t !== "D") return;

      const transportBytes = new TextEncoder().encode(
        bytesToBase64(serializeDataFrame(dataFrame)),
      );

      expect(() =>
        createQrCode([{ mode: "byte", data: transportBytes }], {
          version: preset.densityLevel,
          errorCorrectionLevel: preset.eccLevel,
        }),
      ).not.toThrow();
    },
  );

  // The exact regression US-058 fixes: before it, a high-degree repair symbol
  // grew the frame past QR capacity and was silently skipped, stalling the
  // stream a few seconds in. A payload spanning many source symbols forces
  // the repair phase to draw genuinely high-degree symbols; every such frame
  // must still fit its preset's QR code.
  it.each(Object.entries(PRESET_PARAMETERS))(
    "fits Base64-encoded repair-phase data frames at %s's declared density and ECC level",
    (_name, preset) => {
      const presetChunkSize = deriveChunkSize(
        preset.densityLevel,
        preset.eccLevel,
      );
      // Enough source symbols that repair symbols combine many indices.
      const stream = createFrameStream({
        payload: createTextPayload("y".repeat(presetChunkSize * 50)),
        settings: preset,
        transferId: 1,
        hash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      });
      stream.next(); // header

      let repairFramesChecked = 0;
      let pulls = 0;
      while (repairFramesChecked < 20 && pulls < 5000) {
        pulls++;
        const frame = stream.next().value;
        if (frame?.t !== "D") continue;
        const transportBytes = new TextEncoder().encode(
          bytesToBase64(serializeDataFrame(frame)),
        );
        expect(() =>
          createQrCode([{ mode: "byte", data: transportBytes }], {
            version: preset.densityLevel,
            errorCorrectionLevel: preset.eccLevel,
          }),
        ).not.toThrow();
        repairFramesChecked++;
      }

      expect(repairFramesChecked).toBe(20);
    },
  );
});

describe("chunk size follows a manually lowered density level", () => {
  // Reproduces (as a now-passing positive guarantee) a reported bug: Manual
  // settings used to let density level (QR version) and chunk size be set
  // independently, so lowering density without also lowering chunk size left
  // every data frame too big for the new, lower-capacity QR version. Since
  // US-057 made chunk size a derived value (never an independent setting),
  // that mismatch can no longer occur by construction — lowering density
  // always lowers the derived chunk size with it, so this now asserts the
  // stream keeps fitting and streaming real data after such a change.
  const lowered: SenderSettingsParameters = {
    ...PRESET_PARAMETERS.Balanced,
    densityLevel: 14, // lowered manually from Balanced's 17
  };

  it("derives a smaller symbol size than the original preset's density level", () => {
    const originalChunkSize = deriveChunkSize(
      PRESET_PARAMETERS.Balanced.densityLevel,
      PRESET_PARAMETERS.Balanced.eccLevel,
    );
    const loweredChunkSize = deriveChunkSize(
      lowered.densityLevel,
      lowered.eccLevel,
    );

    const stream = createFrameStream({
      payload: createTextPayload("ABC"),
      settings: lowered,
      transferId: 1,
      hash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    });

    const header = stream.next().value;
    expect(header?.t).toBe("H");
    if (header?.t !== "H") return;

    expect(loweredChunkSize).toBeLessThan(originalChunkSize);
    expect(header.symSz).toBe(loweredChunkSize);
    expect(header.symSz).toBeGreaterThan(0);
  });

  it("yields data frames that actually fit the lowered density/ECC level, so the stream keeps changing", () => {
    const stream = createFrameStream({
      payload: createTextPayload("ABC"),
      settings: lowered,
      transferId: 1,
      hash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    });
    stream.next(); // header

    const dataFrame = stream.next().value;
    expect(dataFrame?.t).toBe("D");
    if (dataFrame?.t !== "D") return;

    const bytes = serializeDataFrame(dataFrame);
    expect(() =>
      createQrCode([{ mode: "byte", data: bytes }], {
        version: lowered.densityLevel,
        errorCorrectionLevel: lowered.eccLevel,
      }),
    ).not.toThrow();
  });
});
