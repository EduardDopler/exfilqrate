import { describe, expect, it } from "vitest";
import { hashPayload, isImageMimeType } from "./index.js";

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
