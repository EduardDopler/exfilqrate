// @see US-016 — encode a payload into a fountain symbol stream.
// @see US-017 — decode a payload from a resilient symbol pool.
import { describe, expect, it } from "vitest";
import { createFountainDecoder, encode, type EncodedSymbol } from "./index";

function bytesOf(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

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
