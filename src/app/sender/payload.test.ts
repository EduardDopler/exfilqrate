import { describe, expect, it } from "vitest";

import {
  createFilePayload,
  createTextPayload,
  ERR_EMPTY_PAYLOAD,
  EmptyPayloadError,
  isImageMimeType,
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

// US-020: Select a file payload.
describe("createFilePayload", () => {
  it("captures the exact bytes, file name, and MIME type of a selected file", async () => {
    const bytes = new Uint8Array([0, 1, 2, 253, 254, 255, 42]);
    const file = new File([bytes], "notes.bin", {
      type: "application/octet-stream",
    });

    const payload = await createFilePayload(file);

    expect(payload.type).toBe("file");
    expect(payload.bytes).toEqual(bytes);
    expect(payload.byteSize).toBe(bytes.byteLength);
    expect(payload.fileName).toBe("notes.bin");
    expect(payload.mimeType).toBe("application/octet-stream");
  });

  it("captures metadata as null when the browser reports none", async () => {
    const file = new File([new Uint8Array([1, 2, 3])], "", { type: "" });

    const payload = await createFilePayload(file);

    expect(payload.fileName).toBeNull();
    expect(payload.mimeType).toBeNull();
  });

  it("rejects an empty selection with ERR_EMPTY_PAYLOAD", async () => {
    await expect(createFilePayload(null)).rejects.toThrow(EmptyPayloadError);
    try {
      await createFilePayload(null);
      expect.unreachable("empty selection should throw");
    } catch (error) {
      expect((error as EmptyPayloadError).code).toBe(ERR_EMPTY_PAYLOAD);
    }
  });
});

// US-028: Preview an image thumbnail on preflight.
describe("isImageMimeType", () => {
  it.each(["image/png", "image/jpeg", "image/svg+xml", "image/webp"])(
    "treats %s as an image",
    (mimeType) => {
      expect(isImageMimeType(mimeType)).toBe(true);
    },
  );

  it.each(["text/plain", "application/pdf", "application/octet-stream"])(
    "treats %s as not an image",
    (mimeType) => {
      expect(isImageMimeType(mimeType)).toBe(false);
    },
  );

  it("treats a missing MIME type as not an image", () => {
    expect(isImageMimeType(null)).toBe(false);
  });
});
