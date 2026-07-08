import { describe, expect, it } from "vitest";
import { decodeVerifiedText, TEXT_DOWNLOAD_FILE_NAME } from "./delivery";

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
