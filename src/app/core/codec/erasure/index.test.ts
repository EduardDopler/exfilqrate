// @see US-016 — encode a payload into a fountain symbol stream.
import { describe, expect, it } from "vitest";
import { encode } from "./index";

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
