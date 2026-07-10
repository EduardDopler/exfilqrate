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
  d: Uint8Array,
): Uint8Array {
  return serializeDataFrame(
    sealFrame(buildDataFrame({ v: PROTOCOL_VERSION, id, seq, d })),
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
      collection.feedFrame(sealedDataFrameBytes(7, seq++, symbol.data));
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

    // Continue the sequence numbering from where the skipped systematic
    // phase left off: the receiver derives each symbol's index set from its
    // sequence number (US-058), so the fed `seq` must match the encoder's
    // real stream position, not restart at zero.
    let seq = k;
    let guard = 0;
    while (collection.getState().status !== "complete" && guard < 10_000) {
      const symbol = symbols.next().value!;
      collection.feedFrame(sealedDataFrameBytes(3, seq++, symbol.data));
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
      collection.feedFrame(sealedDataFrameBytes(5, seq++, symbol.data));
    }

    expect(collection.getProgress().fraction).toBe(1);
  });

  it("returns undefined for getPartialText before a header is detected", () => {
    const collection = createTransferCollection();

    expect(collection.getPartialText()).toBeUndefined();
  });

  it("returns a provisional preview with placeholders for missing text symbols", () => {
    const payload = new TextEncoder().encode(
      "AAAAAAAAAAAAAAAABBBBBBBBBBBBBBBB",
    );
    const symbolSize = 16;
    const k = Math.ceil(payload.length / symbolSize);
    const symbols = encode(payload, symbolSize);

    const collection = createTransferCollection();
    collection.feedFrame(
      sealedHeaderBytes({
        id: 4,
        sz: payload.length,
        sym: k,
        symSz: symbolSize,
      }),
    );
    // No source index count is known yet (no symbol fed), so there is
    // nothing to preview at all.
    expect(collection.getPartialText()).toBe("");

    const first = symbols.next().value!; // index 0: the "A" run
    collection.feedFrame(sealedDataFrameBytes(4, 0, first.data));

    const preview = collection.getPartialText();
    expect(preview?.startsWith("A".repeat(16))).toBe(true);
    expect(preview).toHaveLength(payload.length);
  });

  it("returns the exact final text once complete", () => {
    const payload = new TextEncoder().encode("hello receiver progress test");
    const symbolSize = 16;
    const k = Math.ceil(payload.length / symbolSize);
    const symbols = encode(payload, symbolSize);

    const collection = createTransferCollection();
    collection.feedFrame(
      sealedHeaderBytes({
        id: 6,
        sz: payload.length,
        sym: k,
        symSz: symbolSize,
      }),
    );
    let seq = 0;
    for (let i = 0; i < k; i++) {
      const symbol = symbols.next().value!;
      collection.feedFrame(sealedDataFrameBytes(6, seq++, symbol.data));
    }

    expect(collection.getPartialText()).toBe("hello receiver progress test");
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
    collection.feedFrame(sealedDataFrameBytes(9, 0, source.data));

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
    collection.feedFrame(sealedDataFrameBytes(999, 0, source.data));

    expect(collection.getState().status).toBe("collecting");
  });

  it("ignores a data frame before any header has been detected", () => {
    const payload = new TextEncoder().encode("hi");
    const symbols = encode(payload, 16);
    const source = symbols.next().value!;

    const collection = createTransferCollection();

    expect(() =>
      collection.feedFrame(sealedDataFrameBytes(1, 0, source.data)),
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

// US-062: New Transfer clears the receiver screen.
describe("createTransferCollection reset", () => {
  it("returns to waiting from any state, discarding progress", () => {
    const collection = createTransferCollection();
    collection.feedFrame(
      sealedHeaderBytes({ id: 1, sz: 5, sym: 1, symSz: 16 }),
    );
    expect(collection.getState().status).toBe("collecting");

    collection.reset();

    expect(collection.getState()).toEqual({ status: "waiting" });
  });

  it("lets a subsequent transfer be collected normally after a reset", () => {
    const payload = new TextEncoder().encode("hi");
    const symbolSize = 16;

    const collection = createTransferCollection();
    collection.feedFrame(
      sealedHeaderBytes({ id: 1, sz: 5, sym: 1, symSz: symbolSize }),
    );
    collection.reset();

    const symbols = encode(payload, symbolSize);
    collection.feedFrame(
      sealedHeaderBytes({
        id: 2,
        sz: payload.length,
        sym: 1,
        symSz: symbolSize,
      }),
    );
    const source = symbols.next().value!;
    collection.feedFrame(sealedDataFrameBytes(2, 0, source.data));

    const state = collection.getState();
    expect(state.status).toBe("complete");
  });

  it("notifies subscribers on reset", () => {
    const collection = createTransferCollection();
    collection.feedFrame(
      sealedHeaderBytes({ id: 1, sz: 5, sym: 1, symSz: 16 }),
    );
    const seen: string[] = [];
    collection.subscribe((state) => seen.push(state.status));

    collection.reset();

    expect(seen).toEqual(["waiting"]);
  });
});

// US-064: Sender and receiver throughput readouts.
describe("createTransferCollection getDecodedFrameCount", () => {
  it("starts at zero before any transfer is collected", () => {
    const collection = createTransferCollection();

    expect(collection.getDecodedFrameCount()).toBe(0);
  });

  it("counts every accepted data frame, including duplicates", () => {
    const payload = new TextEncoder().encode(
      "hello receiver, this is a longer test payload",
    );
    const symbolSize = 16;
    const symbols = encode(payload, symbolSize);

    const collection = createTransferCollection();
    collection.feedFrame(
      sealedHeaderBytes({
        id: 1,
        sz: payload.length,
        sym: Math.ceil(payload.length / symbolSize),
        symSz: symbolSize,
      }),
    );

    const first = symbols.next().value!;
    collection.feedFrame(sealedDataFrameBytes(1, 0, first.data));
    expect(collection.getDecodedFrameCount()).toBe(1);

    // Feeding the exact same frame again is still an accepted, decoded
    // frame from the collector's point of view — a duplicate real symbol,
    // not garbage — so it counts again too.
    collection.feedFrame(sealedDataFrameBytes(1, 0, first.data));
    expect(collection.getDecodedFrameCount()).toBe(2);
  });

  it("resets to zero once a new transfer begins collecting", () => {
    const symbolSize = 16;
    const symbols = encode(new TextEncoder().encode("hi"), symbolSize);

    const collection = createTransferCollection();
    collection.feedFrame(
      sealedHeaderBytes({ id: 1, sz: 5, sym: 1, symSz: symbolSize }),
    );
    const symbol = symbols.next().value!;
    collection.feedFrame(sealedDataFrameBytes(1, 0, symbol.data));
    expect(collection.getDecodedFrameCount()).toBe(1);

    collection.reset();

    expect(collection.getDecodedFrameCount()).toBe(0);
  });

  it("does not count garbage or checksum-corrupt bytes", () => {
    const collection = createTransferCollection();
    collection.feedFrame(
      sealedHeaderBytes({ id: 1, sz: 5, sym: 1, symSz: 16 }),
    );

    collection.feedFrame(new Uint8Array([1, 2, 3]));

    expect(collection.getDecodedFrameCount()).toBe(0);
  });
});

// US-037: Resolve a competing-transfer conflict.
describe("createTransferCollection competing-transfer conflict", () => {
  function startCollecting(
    collection: ReturnType<typeof createTransferCollection>,
  ) {
    collection.feedFrame(
      sealedHeaderBytes({ id: 1, sz: 5, sym: 1, symSz: 16 }),
    );
  }

  it("ignores a few brief foreign header frames without raising a conflict", () => {
    const collection = createTransferCollection();
    startCollecting(collection);

    for (let i = 0; i < 3; i++) {
      collection.feedFrame(
        sealedHeaderBytes({ id: 999, sz: 5, sym: 1, symSz: 16 }),
      );
    }

    const state = collection.getState();
    expect(state.status).toBe("collecting");
    if (state.status === "collecting") {
      expect(state.header.id).toBe(1);
    }
  });

  it("raises a conflict once more than 3 consecutive foreign header frames appear", () => {
    const collection = createTransferCollection();
    startCollecting(collection);

    for (let i = 0; i < 4; i++) {
      collection.feedFrame(
        sealedHeaderBytes({ id: 999, sz: 5, sym: 1, symSz: 16 }),
      );
    }

    const state = collection.getState();
    expect(state.status).toBe("conflict");
    if (state.status === "conflict") {
      expect(state.header.id).toBe(1);
      expect(state.foreignHeader.id).toBe(999);
    }
  });

  it("resets the foreign streak when a current-transfer frame arrives in between", () => {
    const collection = createTransferCollection();
    startCollecting(collection);

    collection.feedFrame(
      sealedHeaderBytes({ id: 999, sz: 5, sym: 1, symSz: 16 }),
    );
    collection.feedFrame(
      sealedHeaderBytes({ id: 999, sz: 5, sym: 1, symSz: 16 }),
    );
    // A current-transfer header arrives, resetting the foreign streak.
    collection.feedFrame(
      sealedHeaderBytes({ id: 1, sz: 5, sym: 1, symSz: 16 }),
    );
    collection.feedFrame(
      sealedHeaderBytes({ id: 999, sz: 5, sym: 1, symSz: 16 }),
    );
    collection.feedFrame(
      sealedHeaderBytes({ id: 999, sz: 5, sym: 1, symSz: 16 }),
    );

    expect(collection.getState().status).toBe("collecting");
  });

  it('"continue" keeps the current transfer\'s progress and resumes ignoring the foreign one', () => {
    const payload = new TextEncoder().encode("hello receiver, keep going");
    const symbolSize = 16;
    const k = Math.ceil(payload.length / symbolSize);
    const symbols = encode(payload, symbolSize);

    const collection = createTransferCollection();
    collection.feedFrame(
      sealedHeaderBytes({
        id: 1,
        sz: payload.length,
        sym: k,
        symSz: symbolSize,
      }),
    );
    // Collect one symbol before the conflict appears.
    const first = symbols.next().value!;
    collection.feedFrame(sealedDataFrameBytes(1, 0, first.data));
    const progressBeforeConflict = collection.getProgress().fraction;
    expect(progressBeforeConflict).toBeGreaterThan(0);

    for (let i = 0; i < 4; i++) {
      collection.feedFrame(
        sealedHeaderBytes({ id: 999, sz: 5, sym: 1, symSz: symbolSize }),
      );
    }
    expect(collection.getState().status).toBe("conflict");

    collection.resolveConflict("continue");

    const state = collection.getState();
    expect(state.status).toBe("collecting");
    if (state.status === "collecting") {
      expect(state.header.id).toBe(1);
    }
    // Progress made before the conflict is preserved, not reset.
    expect(collection.getProgress().fraction).toBe(progressBeforeConflict);

    // Collecting the current transfer can still proceed to completion.
    let seq = 1;
    for (let i = 1; i < k; i++) {
      const symbol = symbols.next().value!;
      collection.feedFrame(sealedDataFrameBytes(1, seq++, symbol.data));
    }
    const finalState = collection.getState();
    expect(finalState.status).toBe("complete");
    if (finalState.status === "complete") {
      expect(finalState.payload).toEqual(payload);
    }
  });

  it('"switch" sets the current transfer aside and starts collecting the foreign one', () => {
    const collection = createTransferCollection();
    collection.feedFrame(
      sealedHeaderBytes({ id: 1, sz: 5, sym: 1, symSz: 16 }),
    );

    for (let i = 0; i < 4; i++) {
      collection.feedFrame(
        sealedHeaderBytes({ id: 999, sz: 8, sym: 1, symSz: 16 }),
      );
    }
    expect(collection.getState().status).toBe("conflict");

    collection.resolveConflict("switch");

    const state = collection.getState();
    expect(state.status).toBe("collecting");
    if (state.status === "collecting") {
      expect(state.header.id).toBe(999);
      expect(state.header.sz).toBe(8);
    }
    // Progress resets for the newly adopted transfer.
    expect(collection.getProgress()).toEqual({ fraction: 0, origins: [] });
  });

  it("resolveConflict is a no-op when not currently in conflict", () => {
    const collection = createTransferCollection();
    startCollecting(collection);

    expect(() => collection.resolveConflict("continue")).not.toThrow();
    expect(() => collection.resolveConflict("switch")).not.toThrow();
    expect(collection.getState().status).toBe("collecting");
  });
});
