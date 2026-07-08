import { describe, expect, it } from "vitest";
import { buildHeaderFrame } from "./header-frame";
import { buildDataFrame } from "./data-frame";
import {
  minimumHeaderFrameSize,
  serializeDataFrame,
  serializeHeaderFrame,
} from "./serialize";

// US-013: Compute and verify per-frame CRC-32 checksums (serialization step).
describe("serializeHeaderFrame", () => {
  it("encodes the checksum field as zero regardless of the frame's actual value", () => {
    const frame = {
      ...buildHeaderFrame({
        v: 1,
        id: 42,
        pt: "text",
        sz: 5,
        sym: 1,
        symSz: 16,
        h: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        fps: 10,
        ecc: "M",
      }),
      c: 123456,
    };

    const withZeroedChecksum = serializeHeaderFrame({ ...frame, c: 0 });
    const withNonZeroChecksum = serializeHeaderFrame(frame);

    expect(withNonZeroChecksum).toEqual(withZeroedChecksum);
  });

  it("produces different bytes for different field values", () => {
    const base = buildHeaderFrame({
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
    const changed = { ...base, sz: 6 };

    expect(serializeHeaderFrame(changed)).not.toEqual(
      serializeHeaderFrame(base),
    );
  });

  it("carries file name and MIME metadata in the encoded bytes", () => {
    const withMetadata = buildHeaderFrame({
      v: 1,
      id: 42,
      pt: "file",
      sz: 5,
      n: "config.txt",
      m: "text/plain",
      sym: 1,
      symSz: 16,
      h: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      fps: 10,
      ecc: "M",
    });
    const withoutMetadata = { ...withMetadata, n: undefined, m: undefined };

    expect(serializeHeaderFrame(withMetadata)).not.toEqual(
      serializeHeaderFrame(withoutMetadata),
    );
  });
});

describe("serializeDataFrame", () => {
  it("encodes the checksum field as zero regardless of the frame's actual value", () => {
    const frame = {
      ...buildDataFrame({
        v: 1,
        id: 42,
        seq: 1,
        ix: [2],
        d: new Uint8Array([1, 2, 3]),
      }),
      c: 999,
    };

    expect(serializeDataFrame({ ...frame, c: 0 })).toEqual(
      serializeDataFrame(frame),
    );
  });

  it("produces different bytes when the symbol data changes", () => {
    const base = buildDataFrame({
      v: 1,
      id: 42,
      seq: 1,
      ix: [2],
      d: new Uint8Array([1, 2, 3]),
    });
    const changed = { ...base, d: new Uint8Array([1, 2, 4]) };

    expect(serializeDataFrame(changed)).not.toEqual(serializeDataFrame(base));
  });
});

describe("serializeDataFrame ix (source-index set)", () => {
  it("produces different bytes when the index set changes", () => {
    const base = buildDataFrame({
      v: 1,
      id: 42,
      seq: 1,
      ix: [2],
      d: new Uint8Array([1, 2, 3]),
    });
    const changed = { ...base, ix: [2, 5, 9] };

    expect(serializeDataFrame(changed)).not.toEqual(serializeDataFrame(base));
  });
});

// US-023: no density/ECC combination smaller than this can ever carry a
// header frame, regardless of payload.
describe("minimumHeaderFrameSize", () => {
  it("matches the byte length of the smallest possible real header frame", () => {
    const smallestRealHeader = buildHeaderFrame({
      v: 1,
      id: 1,
      pt: "text",
      sz: 0,
      sym: 1,
      symSz: 1,
      h: "0".repeat(64),
      fps: 1,
      ecc: "L",
    });

    expect(minimumHeaderFrameSize()).toBe(
      serializeHeaderFrame(smallestRealHeader).length,
    );
  });

  it("is smaller than a header carrying file name/MIME metadata", () => {
    const withMetadata = buildHeaderFrame({
      v: 1,
      id: 1,
      pt: "file",
      sz: 0,
      n: "photo.png",
      m: "image/png",
      sym: 1,
      symSz: 1,
      h: "0".repeat(64),
      fps: 1,
      ecc: "L",
    });

    expect(minimumHeaderFrameSize()).toBeLessThan(
      serializeHeaderFrame(withMetadata).length,
    );
  });
});
