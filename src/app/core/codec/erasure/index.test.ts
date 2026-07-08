// @see US-016 — encode a payload into a fountain symbol stream.
// @see US-017 — decode a payload from a resilient symbol pool.
// @see US-018 — report codec progress for the progress grid.
import { describe, expect, it } from "vitest";
import {
  buildSymbolFromFrame,
  createFountainDecoder,
  encode,
  symbolIndicesForSequence,
  type EncodedSymbol,
} from "./index";

function bytesOf(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

// US-058: the source-symbol index set is derived from the sequence number
// rather than transmitted per frame, so sender and receiver must agree on it
// from `seq` and `k` alone.
describe("symbolIndicesForSequence", () => {
  it("maps the systematic phase to the single source index seq", () => {
    const k = 6;
    for (let seq = 0; seq < k; seq++) {
      expect(symbolIndicesForSequence(seq, k)).toEqual([seq]);
    }
  });

  it("is deterministic for a given seq and k", () => {
    const k = 20;
    for (const seq of [0, 5, 19, 20, 100, 9999]) {
      expect(symbolIndicesForSequence(seq, k)).toEqual(
        symbolIndicesForSequence(seq, k),
      );
    }
  });

  it("draws repair symbols with distinct indices in range and degree >= 1", () => {
    const k = 25;
    for (let seq = k; seq < k + 500; seq++) {
      const indices = symbolIndicesForSequence(seq, k);
      expect(indices.length).toBeGreaterThanOrEqual(1);
      expect(indices.length).toBeLessThanOrEqual(k);
      expect(new Set(indices).size).toBe(indices.length);
      for (const index of indices) {
        expect(index).toBeGreaterThanOrEqual(0);
        expect(index).toBeLessThan(k);
      }
    }
  });

  it("actually produces higher-degree repair symbols (the Soliton tail)", () => {
    const k = 40;
    let sawDegreeAtLeastTwo = false;
    for (let seq = k; seq < k + 200; seq++) {
      if (symbolIndicesForSequence(seq, k).length >= 2) {
        sawDegreeAtLeastTwo = true;
        break;
      }
    }
    expect(sawDegreeAtLeastTwo).toBe(true);
  });

  it("matches the index set the encoder used for each yielded symbol", () => {
    const payload = bytesOf(
      "a payload long enough to span many source symbols and repair draws",
    );
    const symbolSize = 4;
    const k = Math.ceil(payload.length / symbolSize);
    const symbols = encode(payload, symbolSize);

    for (let seq = 0; seq < k + 100; seq++) {
      const symbol = symbols.next().value!;
      expect(symbol.indices).toEqual(symbolIndicesForSequence(seq, k));
    }
  });
});

describe("encode", () => {
  it("produces K systematic source symbols first, in order, one per slice", () => {
    const payload = bytesOf("exfilqrate travels over animated QR codes");
    const symbolSize = 8;
    const k = Math.ceil(payload.length / symbolSize);

    const symbols = encode(payload, symbolSize);
    const sourceSymbols = Array.from(
      { length: k },
      () => symbols.next().value!,
    );

    expect(sourceSymbols).toHaveLength(k);
    sourceSymbols.forEach((symbol, index) => {
      expect(symbol.indices).toEqual([index]);
      expect(symbol.k).toBe(k);
      expect(symbol.data).toHaveLength(symbolSize);
    });
  });

  it("generates repair symbols indefinitely after the systematic phase", () => {
    const payload = bytesOf("a short payload");
    const symbolSize = 4;
    const k = Math.ceil(payload.length / symbolSize);

    const symbols = encode(payload, symbolSize);
    for (let i = 0; i < k; i++) {
      symbols.next();
    }

    for (let i = 0; i < 50; i++) {
      const next = symbols.next();
      expect(next.done).toBe(false);
      expect(next.value?.data).toHaveLength(symbolSize);
    }
  });

  it("is deterministic for the systematic phase across two runs", () => {
    const payload = bytesOf("deterministic systematic phase bytes");
    const symbolSize = 6;
    const k = Math.ceil(payload.length / symbolSize);

    const first = Array.from(
      { length: k },
      () => encode(payload, symbolSize).next().value!,
    );
    const run1 = encode(payload, symbolSize);
    const run2 = encode(payload, symbolSize);
    const systematic1 = Array.from({ length: k }, () => run1.next().value!);
    const systematic2 = Array.from({ length: k }, () => run2.next().value!);

    expect(systematic1).toEqual(systematic2);
    expect(first[0]).toEqual(systematic1[0]);
  });

  it("supports binary payloads", () => {
    const payload = new Uint8Array([0, 1, 2, 255, 254, 253, 10, 20, 30]);
    const symbolSize = 3;
    const k = Math.ceil(payload.length / symbolSize);

    const symbols = encode(payload, symbolSize);
    const sourceSymbols = Array.from(
      { length: k },
      () => symbols.next().value!,
    );

    expect(sourceSymbols.map((s) => Array.from(s.data))).toEqual([
      [0, 1, 2],
      [255, 254, 253],
      [10, 20, 30],
    ]);
  });

  it("handles a payload shorter than one symbol (k === 1) and still fountains", () => {
    const payload = bytesOf("hi");
    const symbolSize = 16;

    const symbols = encode(payload, symbolSize);
    const source = symbols.next().value!;
    expect(source.indices).toEqual([0]);
    expect(source.k).toBe(1);

    const repair = symbols.next().value!;
    expect(repair.indices).toEqual([0]);
    expect(symbols.next().done).toBe(false);
  });
});

describe("createFountainDecoder", () => {
  function shuffled<T>(items: readonly T[]): T[] {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j]!, copy[i]!];
    }
    return copy;
  }

  it("reconstructs the original payload from a sufficient subset of symbols", () => {
    const payload = new TextEncoder().encode(
      "exfilqrate travels over animated QR codes",
    );
    const symbolSize = 8;
    const k = Math.ceil(payload.length / symbolSize);
    const symbols = encode(payload, symbolSize);
    const sourceSymbols = Array.from(
      { length: k },
      () => symbols.next().value!,
    );

    const decoder = createFountainDecoder();
    let status: ReturnType<
      ReturnType<typeof createFountainDecoder>["decodeSymbol"]
    > = { complete: false };
    for (const symbol of sourceSymbols) {
      status = decoder.decodeSymbol(symbol);
    }

    if (!status.complete) throw new Error("expected decoding to complete");
    expect(status.payload).toEqual(payload);
  });

  it("tolerates missing, duplicate, and out-of-order symbols", () => {
    const payload = new TextEncoder().encode(
      "a payload that survives dropped, duplicated, and reordered symbols",
    );
    const symbolSize = 6;
    const k = Math.ceil(payload.length / symbolSize);
    const symbols = encode(payload, symbolSize);

    const overhead = Math.ceil(k * 0.5) + 2; // generous θ for test stability
    const pool: EncodedSymbol[] = [];
    for (let i = 0; i < k; i++) {
      pool.push(symbols.next().value!);
    }
    for (let i = 0; i < overhead; i++) {
      pool.push(symbols.next().value!);
    }

    // Drop the first two systematic symbols; repair symbols must cover them.
    const withGaps = pool.slice(2);
    // Duplicate a few entries.
    const withDuplicates = [...withGaps, withGaps[0]!, withGaps[1]!];
    // Feed out of order.
    const feed = shuffled(withDuplicates);

    const decoder = createFountainDecoder();
    let status: ReturnType<
      ReturnType<typeof createFountainDecoder>["decodeSymbol"]
    > = { complete: false };
    for (const symbol of feed) {
      const next = decoder.decodeSymbol(symbol);
      if (next.complete) {
        status = next;
      }
    }
    // The fountain's repair-symbol degree distribution is randomized, so a
    // fixed-size sample occasionally lacks a solvable combination for the
    // dropped indices (a real, expected fountain-coding property, not a
    // decoder bug). A real receiver simply keeps listening; this test does
    // the same, topping up with further repair symbols from the same
    // endless stream until reconstruction completes.
    let guard = 0;
    while (!status.complete && guard < 10_000) {
      status = decoder.decodeSymbol(symbols.next().value!);
      guard++;
    }

    if (!status.complete) throw new Error("expected decoding to complete");
    expect(status.payload).toEqual(payload);

    // Feeding an already-seen symbol again must not throw or change the result.
    expect(() => decoder.decodeSymbol(feed[0]!)).not.toThrow();
  });

  it("is deterministic for a fixed symbol set", () => {
    const payload = new TextEncoder().encode("deterministic decode bytes");
    const symbolSize = 5;
    const k = Math.ceil(payload.length / symbolSize);
    const symbols = encode(payload, symbolSize);
    const fixedSet = Array.from({ length: k }, () => symbols.next().value!);

    const decodeAll = (): unknown => {
      const decoder = createFountainDecoder();
      let status: unknown;
      for (const symbol of fixedSet) {
        status = decoder.decodeSymbol(symbol);
      }
      return status;
    };

    expect(decodeAll()).toEqual(decodeAll());
  });

  it("completes from the single systematic symbol when k === 1", () => {
    const payload = new TextEncoder().encode("hi");
    const symbolSize = 16;
    const symbols = encode(payload, symbolSize);
    const source = symbols.next().value!;

    const decoder = createFountainDecoder();
    const status = decoder.decodeSymbol(source);

    if (!status.complete) throw new Error("expected decoding to complete");
    expect(status.payload).toEqual(payload);
  });
});

// US-035: a receiver previews provisional partial text before full
// reconstruction, using whichever source-index slices are already solved.
describe("FountainDecoder partialData", () => {
  it("reports no slices before any symbol is fed", () => {
    const decoder = createFountainDecoder();

    expect(decoder.partialData()).toEqual([]);
  });

  it("exposes each solved source index's real bytes, leaving unsolved ones undefined", () => {
    const payload = new TextEncoder().encode("partial preview bytes");
    const symbolSize = 4;
    const k = Math.ceil(payload.length / symbolSize);
    const symbols = encode(payload, symbolSize);
    const sourceSymbols = Array.from(
      { length: k },
      () => symbols.next().value!,
    );

    const decoder = createFountainDecoder();
    // Feed only every other systematic symbol.
    sourceSymbols.forEach((symbol, index) => {
      if (index % 2 === 0) {
        decoder.decodeSymbol(symbol);
      }
    });

    const partial = decoder.partialData();
    expect(partial).toHaveLength(k);
    sourceSymbols.forEach((symbol, index) => {
      if (index % 2 === 0) {
        expect(partial[index]).toEqual(symbol.data);
      } else {
        expect(partial[index]).toBeUndefined();
      }
    });
  });
});

// US-032: a receiver reconstructs symbols from wire `DataFrame` fields
// (`ix`/`d` plus the active header's `sym`/`sz`), which carry no genuine
// per-block codec checksum — `buildSymbolFromFrame`'s fixed placeholder
// must still let a decoder actually complete and reassemble correctly.
describe("buildSymbolFromFrame", () => {
  it("reconstructs the original payload from symbols rebuilt without a real per-block checksum", () => {
    const payload = new TextEncoder().encode(
      "a receiver only ever sees ix and d over the wire, never k/bytes/checksum",
    );
    const symbolSize = 7;
    const k = Math.ceil(payload.length / symbolSize);
    const symbols = encode(payload, symbolSize);
    const sourceSymbols = Array.from(
      { length: k },
      () => symbols.next().value!,
    );

    const decoder = createFountainDecoder();
    let status: ReturnType<
      ReturnType<typeof createFountainDecoder>["decodeSymbol"]
    > = { complete: false };
    for (const symbol of sourceSymbols) {
      const wireSymbol = buildSymbolFromFrame(
        symbol.indices,
        symbol.data,
        k,
        payload.length,
      );
      status = decoder.decodeSymbol(wireSymbol);
    }

    if (!status.complete) throw new Error("expected decoding to complete");
    expect(status.payload).toEqual(payload);
  });

  it("still completes and reassembles correctly with repair (higher-degree) symbols rebuilt the same way", () => {
    const payload = new TextEncoder().encode(
      "repair symbols must also decode without a genuine per-block checksum",
    );
    const symbolSize = 5;
    const k = Math.ceil(payload.length / symbolSize);
    const symbols = encode(payload, symbolSize);

    const decoder = createFountainDecoder();
    let status: ReturnType<
      ReturnType<typeof createFountainDecoder>["decodeSymbol"]
    > = { complete: false };
    let guard = 0;
    while (!status.complete && guard < 10_000) {
      const symbol = symbols.next().value!;
      const wireSymbol = buildSymbolFromFrame(
        symbol.indices,
        symbol.data,
        k,
        payload.length,
      );
      status = decoder.decodeSymbol(wireSymbol);
      guard++;
    }

    if (!status.complete) throw new Error("expected decoding to complete");
    expect(status.payload).toEqual(payload);
  });
});

describe("FountainDecoder progress reporting", () => {
  it("reports fraction 0 and empty origins before any symbol is fed", () => {
    const decoder = createFountainDecoder();

    const progress = decoder.progress();

    expect(progress.fraction).toBe(0);
    expect(progress.origins).toEqual([]);
  });

  it("reports a monotonically increasing fraction that reaches 1 on completion", () => {
    const payload = new TextEncoder().encode(
      "progress fraction reporting text",
    );
    const symbolSize = 6;
    const k = Math.ceil(payload.length / symbolSize);
    const symbols = encode(payload, symbolSize);
    const decoder = createFountainDecoder();

    let previousFraction = 0;
    let lastStatus: ReturnType<typeof decoder.decodeSymbol> = {
      complete: false,
    };
    for (let i = 0; i < k; i++) {
      lastStatus = decoder.decodeSymbol(symbols.next().value!);
      const { fraction } = decoder.progress();
      expect(fraction).toBeGreaterThanOrEqual(previousFraction);
      previousFraction = fraction;
    }

    expect(lastStatus.complete).toBe(true);
    expect(decoder.progress().fraction).toBe(1);
  });

  it("distinguishes directly received source symbols from reconstructed ones", () => {
    const payload = new TextEncoder().encode(
      "distinguish direct source symbols from reconstructed repair symbols",
    );
    const symbolSize = 6;
    const k = Math.ceil(payload.length / symbolSize);
    const symbols = encode(payload, symbolSize);
    const sourceSymbols = Array.from(
      { length: k },
      () => symbols.next().value!,
    );

    const decoder = createFountainDecoder();
    // Feed all but the last systematic symbol directly.
    for (const symbol of sourceSymbols.slice(0, -1)) {
      decoder.decodeSymbol(symbol);
    }
    let origins = decoder.progress().origins;
    for (let i = 0; i < k - 1; i++) {
      expect(origins[i]).toBe("direct");
    }
    expect(origins[k - 1]).toBe("missing");

    // Reconstruct the last index via repair symbols instead of feeding it
    // directly. Filter out incidental degree-1 draws from the fountain
    // phase's own degree distribution, so the last index can only be solved
    // through an algebraic combination, not luck.
    let status: ReturnType<typeof decoder.decodeSymbol> = { complete: false };
    while (!status.complete) {
      let symbol = symbols.next().value!;
      while (symbol.indices.length === 1) {
        symbol = symbols.next().value!;
      }
      status = decoder.decodeSymbol(symbol);
    }

    origins = decoder.progress().origins;
    expect(origins[k - 1]).toBe("reconstructed");
  });

  it("degrades to missing/reconstructed only when no direct symbols are ever fed", () => {
    // A "direct" observation of a source slice is any degree-1 block,
    // whether it came from the deliberate systematic phase or (rarely) from
    // the fountain phase's own degree distribution, which can itself draw
    // degree 1 by chance. To exercise a decoder that never sees a direct
    // observation at all, skip the systematic phase and also filter out any
    // incidental degree-1 draws from the repair stream.
    const payload = new TextEncoder().encode(
      "no direct symbols are fed to this decoder at all",
    );
    const symbolSize = 6;
    const k = Math.ceil(payload.length / symbolSize);
    const symbols = encode(payload, symbolSize);
    for (let i = 0; i < k; i++) {
      symbols.next(); // skip the systematic phase
    }
    function nextRepairOnly(): EncodedSymbol {
      let symbol = symbols.next().value!;
      while (symbol.indices.length === 1) {
        symbol = symbols.next().value!;
      }
      return symbol;
    }

    const decoder = createFountainDecoder();
    let status: ReturnType<typeof decoder.decodeSymbol> = { complete: false };
    let guard = 0;
    while (!status.complete && guard < 10_000) {
      status = decoder.decodeSymbol(nextRepairOnly());
      guard++;
    }

    expect(status.complete).toBe(true);
    const { origins } = decoder.progress();
    expect(origins).toHaveLength(k);
    for (const origin of origins) {
      expect(["missing", "reconstructed"]).toContain(origin);
    }
    expect(origins).not.toContain("direct");
  });
});
