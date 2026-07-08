import { afterEach, describe, expect, it, vi } from "vitest";
import {
  decodeVerifiedText,
  suggestedFileName,
  supportsImageCopy,
  TEXT_DOWNLOAD_FILE_NAME,
} from "./delivery";

// US-038: Deliver verified text.
describe("decodeVerifiedText", () => {
  it("decodes exact UTF-8 bytes back to the original Unicode text", () => {
    const text = "café ☕ 日本語 😀";
    const bytes = new TextEncoder().encode(text);

    expect(decodeVerifiedText(bytes)).toBe(text);
  });

  it("preserves CRLF and LF line endings exactly, with no conversion", () => {
    const mixed = "line1\r\nline2\nline3\r\n";
    const bytes = new TextEncoder().encode(mixed);

    expect(decodeVerifiedText(bytes)).toBe(mixed);
  });

  it("decodes an empty payload to an empty string", () => {
    expect(decodeVerifiedText(new Uint8Array(0))).toBe("");
  });
});

describe("TEXT_DOWNLOAD_FILE_NAME", () => {
  it("is a fixed, descriptive file name (text payloads carry no original name)", () => {
    expect(TEXT_DOWNLOAD_FILE_NAME).toBe("received-text.txt");
  });
});

// US-040: Deliver a verified file.
describe("suggestedFileName", () => {
  it("returns the original file name unchanged when it contains no illegal characters", () => {
    expect(suggestedFileName("notes.txt")).toBe("notes.txt");
  });

  it("sanitizes filesystem-illegal characters to dashes (SI-3, UC-05 BR-006)", () => {
    expect(suggestedFileName('a/b\\c:d*e?f"g<h>i|j.txt')).toBe(
      "a-b-c-d-e-f-g-h-i-j.txt",
    );
  });

  it("preserves Unicode characters in the suggested name", () => {
    expect(suggestedFileName("café ☕ 日本語.txt")).toBe("café ☕ 日本語.txt");
  });

  it("falls back to a generic name when no original file name is available", () => {
    expect(suggestedFileName(undefined)).toBe("download");
  });
});

// US-039: Deliver a verified image.
describe("supportsImageCopy", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns true when both ClipboardItem and navigator.clipboard.write exist", () => {
    vi.stubGlobal("ClipboardItem", class {});
    vi.stubGlobal("navigator", { clipboard: { write: vi.fn() } });

    expect(supportsImageCopy()).toBe(true);
  });

  it("returns false when ClipboardItem is unavailable", () => {
    vi.stubGlobal("navigator", { clipboard: { write: vi.fn() } });

    expect(supportsImageCopy()).toBe(false);
  });

  it("returns false when navigator.clipboard.write is unavailable", () => {
    vi.stubGlobal("ClipboardItem", class {});
    vi.stubGlobal("navigator", {});

    expect(supportsImageCopy()).toBe(false);
  });
});
