import { describe, expect, it } from "vitest";
import { buildHeaderFrame } from "./header-frame";
import { buildDataFrame } from "./data-frame";
import { processFrame, sealFrame, verifyFrameChecksum } from "./checksum";

// US-013: Compute and verify per-frame CRC-32 checksums.
function validHeader() {
  return buildHeaderFrame({
    v: 1,
    id: 42,
    pt: "text",
    sz: 5,
    sym: 1,
    symSz: 16,
    h: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    fps: 10,
    ecc: "M",
  });
}

function validData() {
  return buildDataFrame({
    v: 1,
    id: 42,
    seq: 1,
    ix: [2],
    d: new Uint8Array([1, 2, 3, 4]),
  });
}

describe("sealFrame", () => {
  it("computes a non-zero checksum for a header frame", () => {
    const sealed = sealFrame(validHeader());

    expect(sealed.c).not.toBe(0);
  });

  it("computes a non-zero checksum for a data frame", () => {
    const sealed = sealFrame(validData());

    expect(sealed.c).not.toBe(0);
  });
});

describe("verifyFrameChecksum", () => {
  it("accepts a header frame whose checksum matches its content", () => {
    const sealed = sealFrame(validHeader());

    expect(verifyFrameChecksum(sealed)).toBe(true);
  });

  it("accepts a data frame whose checksum matches its content", () => {
    const sealed = sealFrame(validData());

    expect(verifyFrameChecksum(sealed)).toBe(true);
  });

  it("rejects a header frame whose content was corrupted after sealing", () => {
    const sealed = sealFrame(validHeader());
    const corrupted = { ...sealed, sz: sealed.sz + 1 };

    expect(verifyFrameChecksum(corrupted)).toBe(false);
  });

  it("rejects a data frame whose symbol bytes were corrupted after sealing", () => {
    const sealed = sealFrame(validData());
    const corruptedBytes = sealed.d.slice();
    corruptedBytes[0] = ((corruptedBytes[0] ?? 0) + 1) & 0xff;
    const corrupted = { ...sealed, d: corruptedBytes };

    expect(verifyFrameChecksum(corrupted)).toBe(false);
  });

  it("rejects a frame whose checksum field itself was tampered with", () => {
    const sealed = sealFrame(validHeader());
    const tampered = { ...sealed, c: (sealed.c + 1) >>> 0 };

    expect(verifyFrameChecksum(tampered)).toBe(false);
  });
});

describe("processFrame", () => {
  it("accepts a valid frame for further handling", () => {
    const sealed = sealFrame(validHeader());

    const result = processFrame(sealed);

    expect(result).toEqual({ accepted: true, frame: sealed });
  });

  it("silently discards a corrupted frame without throwing", () => {
    const sealed = sealFrame(validData());
    const corrupted = { ...sealed, ix: [...sealed.ix, 99] };

    const result = processFrame(corrupted);

    expect(result).toEqual({ accepted: false });
  });
});
