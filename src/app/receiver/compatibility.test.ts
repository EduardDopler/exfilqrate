import { describe, expect, it } from "vitest";
import {
  buildHeaderFrame,
  sealFrame,
  serializeHeaderFrame,
  PROTOCOL_VERSION,
} from "../core/protocol";
import { createProtocolCompatibility } from "./compatibility";

// US-051: Block receiving on protocol mismatch with guidance.
function sealedHeaderBytes(
  overrides: Partial<Parameters<typeof buildHeaderFrame>[0]> = {},
): Uint8Array {
  const header = sealFrame(
    buildHeaderFrame({
      v: PROTOCOL_VERSION,
      id: 42,
      pt: "text",
      sz: 5,
      sym: 1,
      symSz: 16,
      h: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      fps: 10,
      ecc: "M",
      ...overrides,
    }),
  );
  return serializeHeaderFrame(header);
}

describe("createProtocolCompatibility", () => {
  it("starts compatible", () => {
    const compatibility = createProtocolCompatibility();

    expect(compatibility.getState()).toEqual({ status: "compatible" });
  });

  it("stays compatible when fed a matching header", () => {
    const compatibility = createProtocolCompatibility();

    compatibility.feedFrame(sealedHeaderBytes());

    expect(compatibility.getState()).toEqual({ status: "compatible" });
  });

  it("reports blocked with both observed protocol versions when fed a mismatched header", () => {
    const compatibility = createProtocolCompatibility();

    compatibility.feedFrame(sealedHeaderBytes({ v: PROTOCOL_VERSION + 1 }));

    expect(compatibility.getState()).toEqual({
      status: "blocked",
      senderVersion: PROTOCOL_VERSION + 1,
      receiverVersion: PROTOCOL_VERSION,
    });
  });

  it("notifies subscribers on a protocol mismatch", () => {
    const compatibility = createProtocolCompatibility();
    const seen: string[] = [];
    compatibility.subscribe((state) => seen.push(state.status));

    compatibility.feedFrame(sealedHeaderBytes({ v: PROTOCOL_VERSION + 1 }));

    expect(seen).toEqual(["blocked"]);
  });

  it("recovers to compatible once a matching header is later observed", () => {
    const compatibility = createProtocolCompatibility();
    compatibility.feedFrame(sealedHeaderBytes({ v: PROTOCOL_VERSION + 1 }));

    compatibility.feedFrame(sealedHeaderBytes());

    expect(compatibility.getState()).toEqual({ status: "compatible" });
  });

  it("ignores unrelated or garbage bytes without throwing", () => {
    const compatibility = createProtocolCompatibility();

    expect(() => compatibility.feedFrame(new Uint8Array(0))).not.toThrow();
    expect(() =>
      compatibility.feedFrame(new Uint8Array([1, 2, 3, 4, 5])),
    ).not.toThrow();
    expect(compatibility.getState()).toEqual({ status: "compatible" });
  });

  it("ignores a header frame whose checksum does not verify", () => {
    const compatibility = createProtocolCompatibility();
    const bytes = sealedHeaderBytes({ v: PROTOCOL_VERSION + 1 });
    const corrupted = bytes.slice();
    const offset = bytes.length - 20;
    corrupted[offset] = (corrupted[offset] ?? 0) ^ 0xff;

    compatibility.feedFrame(corrupted);

    expect(compatibility.getState()).toEqual({ status: "compatible" });
  });
});

// US-062: New Transfer clears the receiver screen.
describe("createProtocolCompatibility reset", () => {
  it("returns to compatible, discarding a blocked result", () => {
    const compatibility = createProtocolCompatibility();
    compatibility.feedFrame(sealedHeaderBytes({ v: PROTOCOL_VERSION + 1 }));
    expect(compatibility.getState().status).toBe("blocked");

    compatibility.reset();

    expect(compatibility.getState()).toEqual({ status: "compatible" });
  });

  it("notifies subscribers on reset", () => {
    const compatibility = createProtocolCompatibility();
    compatibility.feedFrame(sealedHeaderBytes({ v: PROTOCOL_VERSION + 1 }));
    const seen: string[] = [];
    compatibility.subscribe((state) => seen.push(state.status));

    compatibility.reset();

    expect(seen).toEqual(["compatible"]);
  });
});
