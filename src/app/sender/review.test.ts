import { describe, expect, it } from "vitest";
import { PROTOCOL_VERSION } from "../core/protocol";
import { hashPayload } from "../core/io";
import { createFilePayload, createTextPayload } from "./payload";
import { createPayloadReview } from "./review";

// @see US-021
describe("createPayloadReview", () => {
  it("starts with a fresh transfer ID, the protocol version, and a computing hash status", () => {
    const payload = createTextPayload("hello");

    const review = createPayloadReview(payload);
    const state = review.getState();

    expect(state.payload).toBe(payload);
    expect(Number.isInteger(state.transferId)).toBe(true);
    expect(state.transferId).toBeGreaterThanOrEqual(1);
    expect(state.transferId).toBeLessThanOrEqual(4294967295);
    expect(state.protocolVersion).toBe(PROTOCOL_VERSION);
    expect(state.hashStatus).toEqual({ state: "computing" });
  });

  it("resolves the hash status to the payload's SHA-256 digest and notifies subscribers", async () => {
    const payload = createTextPayload("hello");
    const expectedHash = await hashPayload(payload.bytes);

    const review = createPayloadReview(payload);
    await new Promise<void>((resolve) => {
      review.subscribe((state) => {
        if (state.hashStatus.state === "ready") {
          resolve();
        }
      });
    });

    expect(review.getState().hashStatus).toEqual({
      state: "ready",
      hash: expectedHash,
    });
  });

  it("draws a different transfer ID for each new review", () => {
    const payload = createTextPayload("hello");

    const first = createPayloadReview(payload).getState().transferId;
    const second = createPayloadReview(payload).getState().transferId;

    // Astronomically unlikely to collide by chance; a real collision would
    // indicate the ID generator (US-044) is not actually being invoked fresh.
    expect(first).not.toBe(second);
  });

  it("guarantees a different transfer ID from a given previous one on restart", () => {
    // US-025: aborting and restarting must issue a genuinely distinct ID, not
    // just a statistically-likely-different one.
    const payload = createTextPayload("hello");
    const first = createPayloadReview(payload).getState().transferId;

    const second = createPayloadReview(payload, first).getState().transferId;

    expect(second).not.toBe(first);
  });

  it("carries file payload fields through to the review", async () => {
    const file = new File([new Uint8Array([1, 2, 3])], "notes.bin", {
      type: "application/octet-stream",
    });
    const payload = await createFilePayload(file);

    const review = createPayloadReview(payload);
    const state = review.getState();

    expect(state.payload).toBe(payload);
    expect(state.payload.type).toBe("file");
  });
});
