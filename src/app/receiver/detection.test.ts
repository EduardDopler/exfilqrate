import { describe, expect, it } from "vitest";
import {
  buildHeaderFrame,
  buildDataFrame,
  sealFrame,
  serializeHeaderFrame,
  serializeDataFrame,
  PROTOCOL_VERSION,
} from "../core/protocol";
import { createTransferDetection } from "./detection";

// US-031: Detect a transfer and display its header.
function sealedHeaderBytes(
  overrides: Partial<Parameters<typeof buildHeaderFrame>[0]> = {},
): Uint8Array {
  const header = sealFrame(
    buildHeaderFrame({
      v: PROTOCOL_VERSION,
      id: 42,
      pt: "text",
      sz: 5,
      sym: 1,
      symSz: 16,
      h: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      fps: 10,
      ecc: "M",
      ...overrides,
    }),
  );
  return serializeHeaderFrame(header);
}

describe("createTransferDetection", () => {
  it("starts in the waiting state", () => {
    const detection = createTransferDetection();

    expect(detection.getState()).toEqual({ status: "waiting" });
  });

  it("moves to detected as soon as a compatible, checksum-valid header frame is fed, with no accept step", () => {
    const detection = createTransferDetection();

    detection.feedFrame(sealedHeaderBytes());

    const state = detection.getState();
    expect(state.status).toBe("detected");
    if (state.status === "detected") {
      expect(state.header.id).toBe(42);
      expect(state.header.pt).toBe("text");
      expect(state.header.sz).toBe(5);
      expect(state.header.sym).toBe(1);
      expect(state.header.h).toBe(
        "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      );
    }
  });

  it("shows file name and MIME type when the payload is a file", () => {
    const detection = createTransferDetection();

    detection.feedFrame(
      sealedHeaderBytes({ pt: "file", n: "report.pdf", m: "application/pdf" }),
    );

    const state = detection.getState();
    expect(state.status).toBe("detected");
    if (state.status === "detected") {
      expect(state.header.pt).toBe("file");
      expect(state.header.n).toBe("report.pdf");
      expect(state.header.m).toBe("application/pdf");
    }
  });

  it("notifies subscribers when a transfer is detected", () => {
    const detection = createTransferDetection();
    const seen: string[] = [];
    detection.subscribe((state) => seen.push(state.status));

    detection.feedFrame(sealedHeaderBytes());

    expect(seen).toEqual(["detected"]);
  });

  it("ignores a header frame whose checksum does not verify", () => {
    const detection = createTransferDetection();
    const bytes = sealedHeaderBytes();
    const corrupted = bytes.slice();
    const offset = bytes.length - 20;
    corrupted[offset] = (corrupted[offset] ?? 0) ^ 0xff;

    detection.feedFrame(corrupted);

    expect(detection.getState()).toEqual({ status: "waiting" });
  });

  it("ignores a header frame with an incompatible protocol version", () => {
    const detection = createTransferDetection();

    detection.feedFrame(sealedHeaderBytes({ v: PROTOCOL_VERSION + 1 }));

    expect(detection.getState()).toEqual({ status: "waiting" });
  });

  it("ignores a decoded data frame (not a header)", () => {
    const detection = createTransferDetection();
    const dataFrame = sealFrame(
      buildDataFrame({
        v: PROTOCOL_VERSION,
        id: 42,
        seq: 0,
        ix: [0],
        d: new Uint8Array([1, 2, 3]),
      }),
    );

    detection.feedFrame(serializeDataFrame(dataFrame));

    expect(detection.getState()).toEqual({ status: "waiting" });
  });

  it("ignores unrelated or garbage bytes without throwing", () => {
    const detection = createTransferDetection();

    expect(() => detection.feedFrame(new Uint8Array(0))).not.toThrow();
    expect(() =>
      detection.feedFrame(new Uint8Array([1, 2, 3, 4, 5])),
    ).not.toThrow();
    expect(detection.getState()).toEqual({ status: "waiting" });
  });

  it("accepts a later header frame for the same transfer id without changing state identity issues", () => {
    const detection = createTransferDetection();
    detection.feedFrame(sealedHeaderBytes());

    detection.feedFrame(sealedHeaderBytes());

    const state = detection.getState();
    expect(state.status).toBe("detected");
    if (state.status === "detected") {
      expect(state.header.id).toBe(42);
    }
  });

  it("ignores a header frame for a different transfer id once a transfer is already detected", () => {
    const detection = createTransferDetection();
    detection.feedFrame(sealedHeaderBytes({ id: 42 }));

    detection.feedFrame(sealedHeaderBytes({ id: 999 }));

    const state = detection.getState();
    expect(state.status).toBe("detected");
    if (state.status === "detected") {
      expect(state.header.id).toBe(42);
    }
  });
});
