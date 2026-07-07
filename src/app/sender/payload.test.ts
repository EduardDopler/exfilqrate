import { describe, expect, it } from "vitest";

import {
  createTextPayload,
  ERR_EMPTY_PAYLOAD,
  EmptyPayloadError,
} from "./payload";

// US-019: Enter a text payload.
describe("createTextPayload", () => {
  it("captures the exact UTF-8 bytes of the entered Unicode text", () => {
    const text = "café ☕ 日本語 😀";
    const payload = createTextPayload(text);

    expect(payload.type).toBe("text");
    expect(payload.bytes).toEqual(new TextEncoder().encode(text));
    expect(payload.byteSize).toBe(new TextEncoder().encode(text).byteLength);
  });

  it("counts Unicode characters by code point for review display", () => {
    // "😀" is a single code point but two UTF-16 units; count it as one.
    const payload = createTextPayload("a😀b");

    expect(payload.characterCount).toBe(3);
  });

  it("preserves CRLF and LF line endings exactly, with no conversion", () => {
    const mixed = "line1\r\nline2\nline3\r\n";
    const payload = createTextPayload(mixed);

    expect(new TextDecoder().decode(payload.bytes)).toBe(mixed);
    expect(payload.bytes).toEqual(new TextEncoder().encode(mixed));
  });

  it("accepts whitespace-only text as a valid payload", () => {
    const payload = createTextPayload("   ");

    expect(payload.byteSize).toBe(3);
  });

  it("rejects an empty payload with ERR_EMPTY_PAYLOAD", () => {
    expect(() => createTextPayload("")).toThrow(EmptyPayloadError);
    try {
      createTextPayload("");
      expect.unreachable("empty text should throw");
    } catch (error) {
      expect((error as EmptyPayloadError).code).toBe(ERR_EMPTY_PAYLOAD);
    }
  });
});
