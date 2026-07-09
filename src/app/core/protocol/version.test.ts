import { describe, expect, it } from "vitest";
import { buildHeaderFrame } from "./header-frame";
import { buildDataFrame } from "./data-frame";
import {
  ERR_PROTO_MISMATCH,
  formatProtocolMismatchMessage,
  isProtocolVersionCompatible,
  PROTOCOL_MISMATCH_RECOVERY_HINT,
  PROTOCOL_VERSION,
} from "./version";

// US-015: Carry and validate the integer protocol version.
describe("PROTOCOL_VERSION", () => {
  it("is the current integer compatibility version", () => {
    expect(PROTOCOL_VERSION).toBe(1);
    expect(Number.isInteger(PROTOCOL_VERSION)).toBe(true);
  });
});

describe("isProtocolVersionCompatible", () => {
  it("treats an exact match against the receiver's version as compatible", () => {
    expect(isProtocolVersionCompatible(1, 1)).toBe(true);
  });

  it("defaults the receiver's version to the current PROTOCOL_VERSION", () => {
    expect(isProtocolVersionCompatible(PROTOCOL_VERSION)).toBe(true);
  });

  it("treats a higher frame version as incompatible", () => {
    expect(isProtocolVersionCompatible(2, 1)).toBe(false);
  });

  it("treats a lower frame version as incompatible", () => {
    expect(isProtocolVersionCompatible(1, 2)).toBe(false);
  });

  it("every built header frame carries the protocol version field", () => {
    const frame = buildHeaderFrame({
      v: PROTOCOL_VERSION,
      id: 1,
      pt: "text",
      sz: 5,
      sym: 1,
      symSz: 16,
      h: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      fps: 10,
      ecc: "M",
    });

    expect(isProtocolVersionCompatible(frame.v)).toBe(true);
  });

  it("every built data frame carries the protocol version field", () => {
    const frame = buildDataFrame({
      v: PROTOCOL_VERSION,
      id: 1,
      seq: 0,
      d: new Uint8Array([1]),
    });

    expect(isProtocolVersionCompatible(frame.v)).toBe(true);
  });

  it("flags a data frame whose version disagrees with the active header (VR-04)", () => {
    const header = buildHeaderFrame({
      v: 1,
      id: 1,
      pt: "text",
      sz: 5,
      sym: 1,
      symSz: 16,
      h: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      fps: 10,
      ecc: "M",
    });
    const data = buildDataFrame({
      v: 2,
      id: 1,
      seq: 0,
      d: new Uint8Array([1]),
    });

    expect(isProtocolVersionCompatible(data.v, header.v)).toBe(false);
  });
});

// US-051: Block receiving on protocol mismatch with guidance.
describe("formatProtocolMismatchMessage", () => {
  it("shows both observed protocol versions in the SI-6 wording", () => {
    expect(formatProtocolMismatchMessage(2, 1)).toBe(
      "Both devices need a matching protocol version (sender 2, receiver 1).",
    );
  });
});

describe("ERR_PROTO_MISMATCH", () => {
  it("is the SI-1/SI-6 result code for a protocol mismatch", () => {
    expect(ERR_PROTO_MISMATCH).toBe("ERR_PROTO_MISMATCH");
  });
});

describe("PROTOCOL_MISMATCH_RECOVERY_HINT", () => {
  it("advises updating both devices and refreshing offline caches", () => {
    expect(PROTOCOL_MISMATCH_RECOVERY_HINT).toMatch(/update/i);
    expect(PROTOCOL_MISMATCH_RECOVERY_HINT).toMatch(/offline cache/i);
  });
});
