import { describe, expect, it } from "vitest";
import { create as createQrCode } from "qrcode";
import { bytesToBase64 } from "../core/codec/qr";
import { serializeDataFrame, verifyFrameChecksum } from "../core/protocol";
import { createTextPayload } from "./payload";
import { PRESET_PARAMETERS, type SenderSettingsParameters } from "./settings";
import { createFrameStream } from "./broadcast";

// US-024: Broadcast the barcode stream.
const settings: SenderSettingsParameters = {
  barcodeFormat: "QR",
  frameRate: 5,
  eccLevel: "Q",
  densityLevel: 10,
  headerRepeatInterval: 3,
  redundancyTarget: 0.25,
  chunkSize: 8,
};

const fields = {
  payload: createTextPayload("a".repeat(40)),
  settings,
  transferId: 123456789,
  hash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
};

describe("createFrameStream", () => {
  it("yields the header frame first, carrying the review's transfer ID and hash", () => {
    const stream = createFrameStream(fields);

    const first = stream.next().value;

    expect(first).toBeDefined();
    expect(first?.t).toBe("H");
    if (first?.t === "H") {
      expect(first.id).toBe(fields.transferId);
      expect(first.h).toBe(fields.hash);
      expect(first.pt).toBe("text");
      expect(first.sz).toBe(fields.payload.byteSize);
      expect(first.symSz).toBe(settings.chunkSize);
      expect(first.sym).toBe(
        Math.ceil(fields.payload.byteSize / settings.chunkSize),
      );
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
      expect(frame.ix.length).toBeGreaterThan(0);
      expect(frame.d.length).toBeGreaterThan(0);
    }
  });

  it("yields the systematic source symbols first, one per source index in order", () => {
    const stream = createFrameStream(fields);
    stream.next(); // header

    const k = Math.ceil(fields.payload.byteSize / settings.chunkSize);
    const sourceIndices: number[] = [];
    for (let i = 0; i < k; i++) {
      let frame = stream.next().value;
      if (frame?.t === "H") {
        frame = stream.next().value; // skip an interleaved header repeat
      }
      if (frame?.t === "D") {
        sourceIndices.push(...frame.ix);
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
  // `chunkSize` is sized so a degree-1 data frame, *after Base64 transport
  // encoding* (US-031), still fits its QR code. This renders the frame the
  // exact way `renderQrFrame` does — Base64 the serialized bytes, then a
  // byte-mode segment — so if either the wire layout or the transport
  // encoding grows, the first data frame of every transfer would silently
  // fail to fit and be skipped forever.
  it.each(Object.entries(PRESET_PARAMETERS))(
    "fits a Base64-encoded degree-1 data frame at %s's declared density and ECC level",
    (_name, preset) => {
      const stream = createFrameStream({
        payload: createTextPayload("x".repeat(preset.chunkSize)),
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
});

describe("mismatched manual density/chunk size settings", () => {
  // Reproduces a reported bug: choosing Manual settings, lowering the
  // density level (QR version) in Advanced without also lowering the chunk
  // size left over from the previous preset (Balanced's 699 bytes) made
  // every data frame too big for the new, lower-capacity QR version. Every
  // data frame silently failed to encode and was skipped, leaving only the
  // (byte-for-byte identical) header frame to redraw on every repeat — which
  // looks like a single static QR code, not a changing stream.
  const mismatched: SenderSettingsParameters = {
    ...PRESET_PARAMETERS.Balanced,
    densityLevel: 18, // lowered manually; chunkSize (699) is unchanged
  };

  it("clamps the header's declared symbol size to what the chosen density/ECC can hold", () => {
    const stream = createFrameStream({
      payload: createTextPayload("ABC"),
      settings: mismatched,
      transferId: 1,
      hash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    });

    const header = stream.next().value;
    expect(header?.t).toBe("H");
    if (header?.t !== "H") return;

    expect(header.symSz).toBeLessThan(mismatched.chunkSize);
    expect(header.symSz).toBeGreaterThan(0);
  });

  it("yields data frames that actually fit the chosen density/ECC level, so the stream is not silently all-header", () => {
    const stream = createFrameStream({
      payload: createTextPayload("ABC"),
      settings: mismatched,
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
        version: mismatched.densityLevel,
        errorCorrectionLevel: mismatched.eccLevel,
      }),
    ).not.toThrow();
  });
});
