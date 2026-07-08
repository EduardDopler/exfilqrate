import { describe, expect, it } from "vitest";
import { buildPartialTextPreview } from "./partial-text";

// US-035: Preview partial text before verification.
describe("buildPartialTextPreview", () => {
  it("returns an empty string when no source index count is known yet", () => {
    expect(buildPartialTextPreview([], 20, 8)).toBe("");
  });

  it("decodes every solved slice as UTF-8 when all slices are present", () => {
    const payload = new TextEncoder().encode("hello world!!!!");
    const symbolSize = 8;
    const slices = [payload.slice(0, 8), payload.slice(8, 16)];

    expect(buildPartialTextPreview(slices, payload.length, symbolSize)).toBe(
      "hello world!!!!",
    );
  });

  it("substitutes a placeholder run for a missing slice, sized to its byte length", () => {
    const payload = new TextEncoder().encode("aaaaaaaabbbbbbbb");
    const symbolSize = 8;
    const slices = [payload.slice(0, 8), undefined];

    const preview = buildPartialTextPreview(slices, payload.length, symbolSize);

    expect(preview.startsWith("aaaaaaaa")).toBe(true);
    expect(preview).toHaveLength(16);
    expect(preview.slice(8)).toBe("░".repeat(8));
  });

  it("sizes the placeholder for a missing final slice to its shorter trailing length", () => {
    const payload = new TextEncoder().encode("abcdefghij"); // 10 bytes
    const symbolSize = 8; // slices: [0..8), [8..10) -> last slice is 2 bytes
    const slices = [payload.slice(0, 8), undefined];

    const preview = buildPartialTextPreview(slices, payload.length, symbolSize);

    expect(preview).toBe("abcdefgh" + "░".repeat(2));
  });

  it("mixes solved and missing slices in the correct order", () => {
    const payload = new TextEncoder().encode("AAAABBBBCCCCDDDD");
    const symbolSize = 4;
    const slices = [
      payload.slice(0, 4),
      undefined,
      payload.slice(8, 12),
      undefined,
    ];

    const preview = buildPartialTextPreview(slices, payload.length, symbolSize);

    expect(preview).toBe("AAAA" + "░".repeat(4) + "CCCC" + "░".repeat(4));
  });
});
