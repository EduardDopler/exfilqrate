import { describe, expect, it } from "vitest";
import { buildDataFrame, validateDataFrame } from "./data-frame";

// US-012: Define the data frame schema.
const validFields = {
  v: 1,
  id: 4294967295,
  seq: 152,
  ix: [98310],
  d: new Uint8Array([1, 2, 3, 4]),
};

describe("buildDataFrame", () => {
  it("builds a data frame carrying every required field", () => {
    const frame = buildDataFrame(validFields);

    expect(frame).toEqual({ t: "D", c: 0, ...validFields });
  });
});

describe("validateDataFrame", () => {
  it("accepts a well-formed data frame", () => {
    const frame = buildDataFrame(validFields);

    const result = validateDataFrame(frame);

    expect(result).toEqual({ valid: true, frame });
  });

  it("rejects a non-object candidate", () => {
    expect(validateDataFrame(null).valid).toBe(false);
    expect(validateDataFrame("nope").valid).toBe(false);
  });

  it("rejects the wrong frame type", () => {
    const frame = { ...buildDataFrame(validFields), t: "H" };

    expect(validateDataFrame(frame).valid).toBe(false);
  });

  it("rejects a non-integer protocol version", () => {
    const frame = { ...buildDataFrame(validFields), v: 1.2 };

    expect(validateDataFrame(frame).valid).toBe(false);
  });

  it.each([0, 4294967296])("rejects an out-of-range transfer id (%s)", (id) => {
    const frame = { ...buildDataFrame(validFields), id };

    expect(validateDataFrame(frame).valid).toBe(false);
  });

  it.each([-1, 2147483648, 1.5])(
    "rejects an out-of-range sequence number (%s)",
    (seq) => {
      const frame = { ...buildDataFrame(validFields), seq };

      expect(validateDataFrame(frame).valid).toBe(false);
    },
  );

  it.each([[[]], [[-1]], [[4294967296]], [[1.5]]])(
    "rejects an invalid source-symbol index set (%j)",
    (ix) => {
      const frame = { ...buildDataFrame(validFields), ix };

      expect(validateDataFrame(frame).valid).toBe(false);
    },
  );

  it("accepts a repair symbol combining several source-symbol indices", () => {
    const frame = { ...buildDataFrame(validFields), ix: [1, 2, 3] };

    expect(validateDataFrame(frame).valid).toBe(true);
  });

  it("rejects empty symbol data", () => {
    const frame = { ...buildDataFrame(validFields), d: new Uint8Array(0) };

    expect(validateDataFrame(frame).valid).toBe(false);
  });

  it("rejects non-binary symbol data", () => {
    const frame = { ...buildDataFrame(validFields), d: "SGVsbG8=" };

    expect(validateDataFrame(frame).valid).toBe(false);
  });

  it("rejects a non-integer checksum", () => {
    const frame = { ...buildDataFrame(validFields), c: 1.5 };

    expect(validateDataFrame(frame).valid).toBe(false);
  });

  it("accepts a data frame whose transfer id matches the active header", () => {
    const frame = buildDataFrame(validFields);

    const result = validateDataFrame(frame, validFields.id);

    expect(result.valid).toBe(true);
  });

  it("rejects a data frame whose transfer id does not match the active header", () => {
    const frame = buildDataFrame(validFields);

    const result = validateDataFrame(frame, validFields.id + 1);

    expect(result.valid).toBe(false);
  });
});
