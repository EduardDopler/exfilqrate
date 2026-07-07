import { describe, expect, it } from "vitest";
import { buildHeaderFrame, validateHeaderFrame } from "./header-frame";

// US-011: Define the header frame schema.
const validTextFields = {
  v: 1,
  id: 4294967295,
  pt: "text" as const,
  sz: 10240,
  sym: 100,
  symSz: 128,
  h: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  fps: 10,
  ecc: "M" as const,
};

const validFileFields = {
  ...validTextFields,
  pt: "file" as const,
  n: "config.txt",
  m: "text/plain",
};

describe("buildHeaderFrame", () => {
  it("builds a header frame carrying every required field", () => {
    const frame = buildHeaderFrame(validTextFields);

    expect(frame).toEqual({
      t: "H",
      c: 0,
      ...validTextFields,
    });
  });

  it("carries file name and MIME metadata when the payload is a file", () => {
    const frame = buildHeaderFrame(validFileFields);

    expect(frame.n).toBe("config.txt");
    expect(frame.m).toBe("text/plain");
  });

  it("omits file name and MIME metadata for a text payload", () => {
    const frame = buildHeaderFrame(validTextFields);

    expect(frame.n).toBeUndefined();
    expect(frame.m).toBeUndefined();
  });
});

describe("validateHeaderFrame", () => {
  it("accepts a well-formed header frame", () => {
    const frame = buildHeaderFrame(validTextFields);

    const result = validateHeaderFrame(frame);

    expect(result).toEqual({ valid: true, frame });
  });

  it("accepts a well-formed file header frame", () => {
    const frame = buildHeaderFrame(validFileFields);

    const result = validateHeaderFrame(frame);

    expect(result.valid).toBe(true);
  });

  it("rejects a non-object candidate", () => {
    expect(validateHeaderFrame(null).valid).toBe(false);
    expect(validateHeaderFrame("nope").valid).toBe(false);
    expect(validateHeaderFrame(42).valid).toBe(false);
  });

  it("rejects the wrong frame type", () => {
    const frame = { ...buildHeaderFrame(validTextFields), t: "D" };

    const result = validateHeaderFrame(frame);

    expect(result.valid).toBe(false);
  });

  it("rejects a non-integer protocol version", () => {
    const frame = { ...buildHeaderFrame(validTextFields), v: 1.5 };

    expect(validateHeaderFrame(frame).valid).toBe(false);
  });

  it.each([0, 4294967296, 1.5])(
    "rejects an out-of-range transfer id (%s)",
    (id) => {
      const frame = { ...buildHeaderFrame(validTextFields), id };

      expect(validateHeaderFrame(frame).valid).toBe(false);
    },
  );

  it("rejects an unsupported payload type", () => {
    const frame = { ...buildHeaderFrame(validTextFields), pt: "video" };

    expect(validateHeaderFrame(frame).valid).toBe(false);
  });

  it.each([0, 10485761])("rejects an out-of-range payload size (%s)", (sz) => {
    const frame = { ...buildHeaderFrame(validTextFields), sz };

    expect(validateHeaderFrame(frame).valid).toBe(false);
  });

  it("rejects a file header frame missing the file name", () => {
    const { n, ...rest } = buildHeaderFrame(validFileFields);

    expect(validateHeaderFrame(rest).valid).toBe(false);
  });

  it.each([0, 65536])(
    "rejects an out-of-range source symbol count (%s)",
    (sym) => {
      const frame = { ...buildHeaderFrame(validTextFields), sym };

      expect(validateHeaderFrame(frame).valid).toBe(false);
    },
  );

  it.each([15, 513])("rejects an out-of-range symbol size (%s)", (symSz) => {
    const frame = { ...buildHeaderFrame(validTextFields), symSz };

    expect(validateHeaderFrame(frame).valid).toBe(false);
  });

  it.each([
    "E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855", // uppercase
    "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b8", // too short
    "not-a-hex-string-------------------------------------------zzzz",
  ])("rejects a malformed SHA-256 hash", (h) => {
    const frame = { ...buildHeaderFrame(validTextFields), h };

    expect(validateHeaderFrame(frame).valid).toBe(false);
  });

  it.each([0, 31])("rejects an out-of-range frame rate (%s)", (fps) => {
    const frame = { ...buildHeaderFrame(validTextFields), fps };

    expect(validateHeaderFrame(frame).valid).toBe(false);
  });

  it("rejects an unsupported ECC level", () => {
    const frame = { ...buildHeaderFrame(validTextFields), ecc: "X" };

    expect(validateHeaderFrame(frame).valid).toBe(false);
  });

  it("rejects a non-integer checksum", () => {
    const frame = { ...buildHeaderFrame(validTextFields), c: 1.5 };

    expect(validateHeaderFrame(frame).valid).toBe(false);
  });
});
