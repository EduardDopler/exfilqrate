import { describe, expect, it } from "vitest";
import { formatByteSize, hashPayload, isImageMimeType } from "./index.js";

// @see US-041
describe("hashPayload", () => {
  it("hashes an empty payload to the well-known empty-string SHA-256", async () => {
    const hash = await hashPayload(new Uint8Array(0));

    expect(hash).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    );
  });

  it("hashes non-empty payload bytes to a known SHA-256 digest", async () => {
    // SHA-256("exfilqrate"), cross-checked independently via Node's WebCrypto.
    const bytes = new TextEncoder().encode("exfilqrate");

    const hash = await hashPayload(bytes);

    expect(hash).toBe(
      "cc229a0fe9da6f6b96e148574607e18718a4ccdebafe0707ed329d109751d0c8",
    );
  });

  it("returns a lowercase 64-character hex string", async () => {
    const bytes = new Uint8Array([1, 2, 3, 4, 5]);

    const hash = await hashPayload(bytes);

    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("is deterministic for identical input bytes", async () => {
    const bytes = new Uint8Array([9, 8, 7, 6]);

    const first = await hashPayload(bytes);
    const second = await hashPayload(new Uint8Array(bytes));

    expect(first).toBe(second);
  });

  it("produces different digests for different input bytes", async () => {
    const a = await hashPayload(new Uint8Array([1]));
    const b = await hashPayload(new Uint8Array([2]));

    expect(a).not.toBe(b);
  });
});

// US-028: Preview an image thumbnail on preflight (sender).
// US-039: Deliver a verified image (receiver).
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

// @see US-060, US-031 — human-readable size display
describe("formatByteSize", () => {
  it("shows an exact count with no unit conversion below 1024 bytes", () => {
    expect(formatByteSize(512, "en-US")).toBe("512 bytes");
  });

  it("shows a one-decimal KB figure alongside the exact byte count", () => {
    expect(formatByteSize(4300, "en-US")).toBe("4.2 KB (4,300 bytes)");
  });

  it("rounds to one decimal place", () => {
    expect(formatByteSize(1536, "en-US")).toBe("1.5 KB (1,536 bytes)");
  });

  it("steps up through MB/GB/TB for larger sizes", () => {
    expect(formatByteSize(5 * 1024 * 1024, "en-US")).toBe(
      "5.0 MB (5,242,880 bytes)",
    );
    expect(formatByteSize(3 * 1024 * 1024 * 1024, "en-US")).toBe(
      "3.0 GB (3,221,225,472 bytes)",
    );
    expect(formatByteSize(2 * 1024 * 1024 * 1024 * 1024, "en-US")).toBe(
      "2.0 TB (2,199,023,255,552 bytes)",
    );
  });

  it("caps at TB rather than inventing a larger unit", () => {
    expect(formatByteSize(2048 * 1024 * 1024 * 1024 * 1024, "en-US")).toBe(
      "2,048.0 TB (2,251,799,813,685,248 bytes)",
    );
  });

  it("is locale-aware for both the rounded figure and the exact count", () => {
    expect(formatByteSize(4300, "de-DE")).toBe("4,2 KB (4.300 bytes)");
  });

  it("treats exactly 1024 bytes as 1.0 KB, not 1024 bytes", () => {
    expect(formatByteSize(1024, "en-US")).toBe("1.0 KB (1,024 bytes)");
  });

  it("treats zero bytes as an exact count", () => {
    expect(formatByteSize(0, "en-US")).toBe("0 bytes");
  });
});
