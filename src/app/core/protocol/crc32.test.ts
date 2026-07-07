import { describe, expect, it } from "vitest";
import { crc32 } from "./crc32";

// US-013: Compute and verify per-frame CRC-32 checksums.
describe("crc32", () => {
  it("returns 0 for an empty input", () => {
    expect(crc32(new Uint8Array(0))).toBe(0);
  });

  it("matches the well-known CRC-32/ISO-HDLC check value", () => {
    const bytes = new TextEncoder().encode("123456789");

    expect(crc32(bytes)).toBe(0xcbf43926);
  });

  it("produces different checksums for different inputs", () => {
    const a = new TextEncoder().encode("hello");
    const b = new TextEncoder().encode("hellp");

    expect(crc32(a)).not.toBe(crc32(b));
  });

  it("is deterministic", () => {
    const bytes = new TextEncoder().encode("exfilqrate");

    expect(crc32(bytes)).toBe(crc32(bytes));
  });
});
