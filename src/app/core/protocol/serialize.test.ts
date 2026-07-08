import { describe, expect, it } from "vitest";
import { buildHeaderFrame } from "./header-frame";
import { buildDataFrame } from "./data-frame";
import { sealFrame, verifyFrameChecksum } from "./checksum";
import {
  decodeFrame,
  deserializeDataFrame,
  deserializeHeaderFrame,
  minimumHeaderFrameSize,
  serializeDataFrame,
  serializeHeaderFrame,
} from "./serialize";

// US-013: Compute and verify per-frame CRC-32 checksums (serialization step).
describe("serializeHeaderFrame", () => {
  it("encodes the real checksum value onto the wire, not zero (US-031 fix)", () => {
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

    expect(withNonZeroChecksum).not.toEqual(withZeroedChecksum);
    expect(withNonZeroChecksum.length).toBe(withZeroedChecksum.length);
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
  it("encodes the real checksum value onto the wire, not zero (US-031 fix)", () => {
    const frame = {
      ...buildDataFrame({
        v: 1,
        id: 42,
        seq: 1,
        d: new Uint8Array([1, 2, 3]),
      }),
      c: 999,
    };

    expect(serializeDataFrame({ ...frame, c: 0 })).not.toEqual(
      serializeDataFrame(frame),
    );
  });

  it("produces different bytes when the symbol data changes", () => {
    const base = buildDataFrame({
      v: 1,
      id: 42,
      seq: 1,
      d: new Uint8Array([1, 2, 3]),
    });
    const changed = { ...base, d: new Uint8Array([1, 2, 4]) };

    expect(serializeDataFrame(changed)).not.toEqual(serializeDataFrame(base));
  });
});

// US-058: with the source-symbol index set derived from `seq` rather than
// transmitted, a data frame is a constant size for a fixed payload length,
// regardless of the encoded symbol's degree.
describe("serializeDataFrame constant size (US-058)", () => {
  it("serializes to equal length for the same payload size at any sequence", () => {
    const d = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);
    const lengths = [0, 1, 5, 152, 9999].map(
      (seq) =>
        serializeDataFrame(buildDataFrame({ v: 1, id: 42, seq, d })).length,
    );

    expect(new Set(lengths).size).toBe(1);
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

// US-031: a receiver must be able to parse a header/data frame back out of
// the exact bytes a sender put on the wire, including its real checksum.
describe("deserializeHeaderFrame / deserializeDataFrame / decodeFrame", () => {
  const header = sealFrame(
    buildHeaderFrame({
      v: 1,
      id: 42,
      pt: "file",
      sz: 1024,
      n: "notes.txt",
      m: "text/plain",
      sym: 7,
      symSz: 128,
      h: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      fps: 10,
      ecc: "Q",
    }),
  );
  const dataFrame = sealFrame(
    buildDataFrame({
      v: 1,
      id: 42,
      seq: 3,
      d: new Uint8Array([9, 8, 7, 6, 5]),
    }),
  );

  it("round-trips a header frame through serialize -> deserialize with a verifiable checksum", () => {
    const decoded = deserializeHeaderFrame(serializeHeaderFrame(header));

    expect(decoded).toEqual(header);
    expect(decoded && verifyFrameChecksum(decoded)).toBe(true);
  });

  it("round-trips a data frame through serialize -> deserialize with a verifiable checksum", () => {
    const decoded = deserializeDataFrame(serializeDataFrame(dataFrame));

    expect(decoded).toEqual(dataFrame);
    expect(decoded && verifyFrameChecksum(decoded)).toBe(true);
  });

  it("fails the checksum after a bit flips in transit", () => {
    const bytes = serializeHeaderFrame(header);
    const corrupted = bytes.slice();
    // Flip a byte inside the fixed-length SHA-256 hex string field, which
    // keeps every other field's structure (lengths, type/ECC bytes) intact
    // so only the checksum comparison is expected to fail.
    const offset = bytes.length - 20;
    corrupted[offset] = (corrupted[offset] ?? 0) ^ 0xff;

    const decoded = deserializeHeaderFrame(corrupted);

    expect(decoded).toBeDefined();
    expect(decoded && verifyFrameChecksum(decoded)).toBe(false);
  });

  it("returns undefined for a data frame parsed as a header, and vice versa", () => {
    expect(
      deserializeHeaderFrame(serializeDataFrame(dataFrame)),
    ).toBeUndefined();
    expect(deserializeDataFrame(serializeHeaderFrame(header))).toBeUndefined();
  });

  it("returns undefined for truncated or empty bytes", () => {
    const bytes = serializeHeaderFrame(header);

    expect(deserializeHeaderFrame(bytes.slice(0, 5))).toBeUndefined();
    expect(deserializeHeaderFrame(new Uint8Array(0))).toBeUndefined();
    expect(deserializeDataFrame(new Uint8Array(0))).toBeUndefined();
  });

  it("decodeFrame dispatches to the right deserializer based on the type bit", () => {
    expect(decodeFrame(serializeHeaderFrame(header))).toEqual(header);
    expect(decodeFrame(serializeDataFrame(dataFrame))).toEqual(dataFrame);
    expect(decodeFrame(new Uint8Array(0))).toBeUndefined();
  });
});
