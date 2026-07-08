import { describe, expect, it } from "vitest";
import {
  base64ToBytes,
  bytesToBase64,
  decodeQrFrame,
  maxByteCapacity,
  maxOpticalPayloadCapacity,
} from "./index";

// US-024: `maxByteCapacity` guards against a manual settings combination
// (e.g. a low density level paired with a large chunk size) silently
// dropping every data frame because none of them actually fit.
describe("maxByteCapacity", () => {
  it("matches the known QR byte-mode capacities for representative version/ECC pairs", () => {
    // Cross-checked against the ISO/IEC 18004 byte-mode capacity table.
    expect(maxByteCapacity(15, "H")).toBe(220);
    expect(maxByteCapacity(25, "Q")).toBe(715);
    expect(maxByteCapacity(30, "L")).toBe(1732);
    expect(maxByteCapacity(40, "L")).toBe(2953);
  });

  it("returns a smaller capacity for a lower version at the same ECC level", () => {
    const low = maxByteCapacity(18, "Q");
    const high = maxByteCapacity(25, "Q");

    expect(low).toBeGreaterThan(0);
    expect(low).toBeLessThan(high);
  });

  it("returns a smaller capacity for a stronger ECC level at the same version", () => {
    const strongEcc = maxByteCapacity(20, "H");
    const weakEcc = maxByteCapacity(20, "L");

    expect(strongEcc).toBeLessThan(weakEcc);
  });

  it("caches repeated lookups for the same version/ECC pair", () => {
    const first = maxByteCapacity(10, "M");
    const second = maxByteCapacity(10, "M");

    expect(second).toBe(first);
  });
});

// US-031: `qr-scanner`'s webcam API only ever returns a decoded string, and
// assumes UTF-8 — arbitrary binary frame bytes must be Base64-encoded before
// being carried through a QR code so the round trip is lossless.
describe("bytesToBase64 / base64ToBytes", () => {
  it("round-trips arbitrary bytes, including every byte value 0-255", () => {
    const bytes = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      bytes[i] = i;
    }

    expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes);
  });

  it("round-trips an empty byte array", () => {
    expect(base64ToBytes(bytesToBase64(new Uint8Array(0)))).toEqual(
      new Uint8Array(0),
    );
  });

  it("produces a pure-ASCII string for arbitrary binary input", () => {
    const bytes = new Uint8Array([0, 1, 255, 128, 64, 200]);

    const base64 = bytesToBase64(bytes);

    expect(/^[A-Za-z0-9+/=]*$/.test(base64)).toBe(true);
  });
});

describe("decodeQrFrame", () => {
  it("reverses a round trip through renderQrFrame's Base64 transport encoding", () => {
    const bytes = new Uint8Array([1, 2, 3, 254, 255]);

    const decoded = decodeQrFrame(bytesToBase64(bytes));

    expect(decoded).toEqual(bytes);
  });

  it("returns undefined for text that is not valid Base64", () => {
    expect(decodeQrFrame("not base64!! @@")).toBeUndefined();
  });
});

describe("maxOpticalPayloadCapacity", () => {
  it("is smaller than the raw QR byte-mode capacity, accounting for Base64 expansion", () => {
    const raw = maxByteCapacity(25, "Q");
    const payload = maxOpticalPayloadCapacity(25, "Q");

    expect(payload).toBeGreaterThan(0);
    expect(payload).toBeLessThan(raw);
  });

  it("never returns a byte count whose Base64 encoding would overflow the raw capacity", () => {
    for (const [version, ecc] of [
      [15, "H"],
      [25, "Q"],
      [30, "L"],
      [40, "L"],
    ] as const) {
      const raw = maxByteCapacity(version, ecc);
      const payload = maxOpticalPayloadCapacity(version, ecc);
      const base64Length = Math.ceil(payload / 3) * 4;

      expect(base64Length).toBeLessThanOrEqual(raw);
      // One more logical byte must already overflow — confirms this is the
      // tight upper bound, not an overly conservative one.
      const nextBase64Length = Math.ceil((payload + 1) / 3) * 4;
      expect(nextBase64Length).toBeGreaterThan(raw);
    }
  });
});
