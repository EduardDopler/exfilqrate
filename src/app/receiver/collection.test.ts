import { describe, expect, it } from "vitest";
import { encode } from "../core/codec/erasure";
import {
  buildDataFrame,
  buildHeaderFrame,
  PROTOCOL_VERSION,
  sealFrame,
  serializeDataFrame,
  serializeHeaderFrame,
} from "../core/protocol";
import { createTransferCollection } from "./collection";

// US-032: Join a transfer already in progress.
const HASH = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

function sealedHeaderBytes(fields: {
  id: number;
  sz: number;
  sym: number;
  symSz: number;
}): Uint8Array {
  return serializeHeaderFrame(
    sealFrame(
      buildHeaderFrame({
        v: PROTOCOL_VERSION,
        id: fields.id,
        pt: "text",
        sz: fields.sz,
        sym: fields.sym,
        symSz: fields.symSz,
        h: HASH,
        fps: 10,
        ecc: "M",
      }),
    ),
  );
}

function sealedDataFrameBytes(
  id: number,
  seq: number,
  ix: readonly number[],
  d: Uint8Array,
): Uint8Array {
  return serializeDataFrame(
    sealFrame(buildDataFrame({ v: PROTOCOL_VERSION, id, seq, ix: [...ix], d })),
  );
}

describe("createTransferCollection", () => {
  it("starts in the waiting state", () => {
    const collection = createTransferCollection();

    expect(collection.getState()).toEqual({ status: "waiting" });
  });

  it("moves to collecting once a header is detected", () => {
    const collection = createTransferCollection();

    collection.feedFrame(
      sealedHeaderBytes({ id: 1, sz: 5, sym: 1, symSz: 16 }),
    );

    const state = collection.getState();
    expect(state.status).toBe("collecting");
    if (state.status === "collecting") {
      expect(state.header.id).toBe(1);
    }
  });

  it("reconstructs the full payload once enough data frames are collected", () => {
    const payload = new TextEncoder().encode(
      "hello receiver, this is a longer test payload",
    );
    const symbolSize = 16;
    const symbols = encode(payload, symbolSize);
    const k = Math.ceil(payload.length / symbolSize);

    const collection = createTransferCollection();
    collection.feedFrame(
      sealedHeaderBytes({
        id: 7,
        sz: payload.length,
        sym: k,
        symSz: symbolSize,
      }),
    );

    let seq = 0;
    for (let i = 0; i < k; i++) {
      const symbol = symbols.next().value!;
      collection.feedFrame(
        sealedDataFrameBytes(7, seq++, symbol.indices, symbol.data),
      );
    }

    const state = collection.getState();
    expect(state.status).toBe("complete");
    if (state.status === "complete") {
      expect(state.payload).toEqual(payload);
      expect(state.header.id).toBe(7);
    }
  });

  it("reconstructs the full payload from symbols collected only after joining late (no dependency on earlier frames)", () => {
    // Simulates a receiver that starts aiming only after the sender has
    // already been streaming: the systematic phase is never fed at all —
    // only repair symbols pulled from after that point, matching UC-06's
    // "no dependency on frames missed before the receiver started".
    const payload = new TextEncoder().encode(
      "a payload reconstructed only from symbols observed after joining late",
    );
    const symbolSize = 16;
    const k = Math.ceil(payload.length / symbolSize);
    const symbols = encode(payload, symbolSize);
    for (let i = 0; i < k; i++) {
      symbols.next(); // the "missed" systematic phase — never fed below
    }

    const collection = createTransferCollection();
    collection.feedFrame(
      sealedHeaderBytes({
        id: 3,
        sz: payload.length,
        sym: k,
        symSz: symbolSize,
      }),
    );

    let seq = 0;
    let guard = 0;
    while (collection.getState().status !== "complete" && guard < 10_000) {
      const symbol = symbols.next().value!;
      collection.feedFrame(
        sealedDataFrameBytes(3, seq++, symbol.indices, symbol.data),
      );
      guard++;
    }

    const state = collection.getState();
    expect(state.status).toBe("complete");
    if (state.status === "complete") {
      expect(state.payload).toEqual(payload);
    }
  });

  it("reports progress via getProgress, reaching fraction 1 once complete", () => {
    const payload = new TextEncoder().encode("hello receiver progress test");
    const symbolSize = 16;
    const k = Math.ceil(payload.length / symbolSize);
    const symbols = encode(payload, symbolSize);

    const collection = createTransferCollection();
    expect(collection.getProgress()).toEqual({ fraction: 0, origins: [] });

    collection.feedFrame(
      sealedHeaderBytes({
        id: 5,
        sz: payload.length,
        sym: k,
        symSz: symbolSize,
      }),
    );
    expect(collection.getProgress().fraction).toBe(0);

    let seq = 0;
    for (let i = 0; i < k; i++) {
      const symbol = symbols.next().value!;
      collection.feedFrame(
        sealedDataFrameBytes(5, seq++, symbol.indices, symbol.data),
      );
    }

    expect(collection.getProgress().fraction).toBe(1);
  });

  it("notifies subscribers on both the collecting and complete transitions", () => {
    const payload = new TextEncoder().encode("hi");
    const symbolSize = 16;
    const symbols = encode(payload, symbolSize);

    const collection = createTransferCollection();
    const seen: string[] = [];
    collection.subscribe((state) => seen.push(state.status));

    collection.feedFrame(
      sealedHeaderBytes({
        id: 9,
        sz: payload.length,
        sym: 1,
        symSz: symbolSize,
      }),
    );
    const source = symbols.next().value!;
    collection.feedFrame(
      sealedDataFrameBytes(9, 0, source.indices, source.data),
    );

    expect(seen).toEqual(["collecting", "complete"]);
  });

  it("ignores a data frame for a different transfer id while collecting", () => {
    const payload = new TextEncoder().encode("hi");
    const symbolSize = 16;
    const symbols = encode(payload, symbolSize);

    const collection = createTransferCollection();
    collection.feedFrame(
      sealedHeaderBytes({
        id: 1,
        sz: payload.length,
        sym: 1,
        symSz: symbolSize,
      }),
    );
    const source = symbols.next().value!;
    collection.feedFrame(
      sealedDataFrameBytes(999, 0, source.indices, source.data),
    );

    expect(collection.getState().status).toBe("collecting");
  });

  it("ignores a data frame before any header has been detected", () => {
    const payload = new TextEncoder().encode("hi");
    const symbols = encode(payload, 16);
    const source = symbols.next().value!;

    const collection = createTransferCollection();

    expect(() =>
      collection.feedFrame(
        sealedDataFrameBytes(1, 0, source.indices, source.data),
      ),
    ).not.toThrow();
    expect(collection.getState()).toEqual({ status: "waiting" });
  });

  it("ignores unrelated or garbage bytes without throwing at any stage", () => {
    const collection = createTransferCollection();

    expect(() => collection.feedFrame(new Uint8Array([1, 2, 3]))).not.toThrow();
    collection.feedFrame(
      sealedHeaderBytes({ id: 1, sz: 5, sym: 1, symSz: 16 }),
    );
    expect(() => collection.feedFrame(new Uint8Array([4, 5, 6]))).not.toThrow();
    expect(collection.getState().status).toBe("collecting");
  });
});
