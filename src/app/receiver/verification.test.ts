import { describe, expect, it } from "vitest";
import { encode } from "../core/codec/erasure";
import { hashPayload } from "../core/io";
import {
  buildDataFrame,
  buildHeaderFrame,
  PROTOCOL_VERSION,
  sealFrame,
  serializeDataFrame,
  serializeHeaderFrame,
} from "../core/protocol";
import { createTransferCollection } from "./collection";
import { createTransferVerification } from "./verification";

// US-042: Verify the reconstructed payload hash.
const WRONG_HASH = "0".repeat(64);

function sealedHeaderBytes(fields: {
  id: number;
  sz: number;
  sym: number;
  symSz: number;
  hash: string;
}): Uint8Array {
  return serializeHeaderFrame(
    sealFrame(
      buildHeaderFrame({
        v: PROTOCOL_VERSION,
        id: fields.id,
        pt: "text",
        sz: fields.sz,
        sym: fields.sym,
        symSz: fields.symSz,
        h: fields.hash,
        fps: 10,
        ecc: "M",
      }),
    ),
  );
}

function sealedDataFrameBytes(
  id: number,
  seq: number,
  d: Uint8Array,
): Uint8Array {
  return serializeDataFrame(
    sealFrame(buildDataFrame({ v: PROTOCOL_VERSION, id, seq, d })),
  );
}

/** Feeds a full payload through a fresh collection until it completes,
 * sealed under the given header hash, and returns the completed
 * collection. */
async function collectFullTransfer(
  payload: Uint8Array,
  headerHash: string,
): Promise<ReturnType<typeof createTransferCollection>> {
  const symbolSize = 16;
  const symbols = encode(payload, symbolSize);
  const k = Math.ceil(payload.length / symbolSize);

  const collection = createTransferCollection();
  collection.feedFrame(
    sealedHeaderBytes({
      id: 11,
      sz: payload.length,
      sym: k,
      symSz: symbolSize,
      hash: headerHash,
    }),
  );

  let seq = 0;
  let guard = 0;
  while (collection.getState().status !== "complete" && guard < 10_000) {
    const symbol = symbols.next().value!;
    collection.feedFrame(sealedDataFrameBytes(11, seq++, symbol.data));
    guard++;
  }

  return collection;
}

describe("createTransferVerification", () => {
  it("starts in the pending state before the transfer completes", () => {
    const collection = createTransferCollection();
    const verification = createTransferVerification(collection);

    expect(verification.getState()).toEqual({ status: "pending" });
  });

  it("moves to verifying as soon as the transfer completes, then to verified on a hash match", async () => {
    const payload = new TextEncoder().encode(
      "hello receiver, verify this exact payload",
    );
    const expectedHash = await hashPayload(payload);
    const collection = await collectFullTransfer(payload, expectedHash);
    const verification = createTransferVerification(collection);

    expect(verification.getState()).toEqual({ status: "verifying" });

    await waitUntilSettled(
      () => verification.getState().status !== "verifying",
    );

    expect(verification.getState()).toEqual({
      status: "verified",
      hash: expectedHash,
    });
  });

  it("reports failed on a hash mismatch and never a verified hash", async () => {
    const payload = new TextEncoder().encode("a tampered-in-transit payload");
    const collection = await collectFullTransfer(payload, WRONG_HASH);
    const verification = createTransferVerification(collection);

    await waitUntilSettled(
      () => verification.getState().status !== "verifying",
    );

    expect(verification.getState()).toEqual({ status: "failed" });
  });

  it("notifies subscribers on each transition", async () => {
    const payload = new TextEncoder().encode("subscriber notification check");
    const expectedHash = await hashPayload(payload);
    const collection = await collectFullTransfer(payload, expectedHash);
    const verification = createTransferVerification(collection);

    const seen: string[] = [];
    verification.subscribe((state) => seen.push(state.status));

    await waitUntilSettled(
      () => verification.getState().status !== "verifying",
    );

    expect(seen).toEqual(["verified"]);
  });
});

// US-062: New Transfer clears the receiver screen.
describe("createTransferVerification reset", () => {
  it("returns to pending, discarding a verified result", async () => {
    const payload = new TextEncoder().encode("reset after verifying");
    const expectedHash = await hashPayload(payload);
    const collection = await collectFullTransfer(payload, expectedHash);
    const verification = createTransferVerification(collection);
    await waitUntilSettled(
      () => verification.getState().status !== "verifying",
    );
    expect(verification.getState().status).toBe("verified");

    verification.reset();

    expect(verification.getState()).toEqual({ status: "pending" });
  });

  it("verifies a subsequent transfer again after a reset, not just once ever", async () => {
    const firstPayload = new TextEncoder().encode("first transfer");
    const firstHash = await hashPayload(firstPayload);
    const collection = await collectFullTransfer(firstPayload, firstHash);
    const verification = createTransferVerification(collection);
    await waitUntilSettled(
      () => verification.getState().status !== "verifying",
    );

    verification.reset();
    collection.reset();

    const secondPayload = new TextEncoder().encode("second transfer");
    const secondHash = await hashPayload(secondPayload);
    const symbolSize = 16;
    const symbols = encode(secondPayload, symbolSize);
    const k = Math.ceil(secondPayload.length / symbolSize);
    collection.feedFrame(
      sealedHeaderBytes({
        id: 22,
        sz: secondPayload.length,
        sym: k,
        symSz: symbolSize,
        hash: secondHash,
      }),
    );
    let seq = 0;
    let guard = 0;
    while (collection.getState().status !== "complete" && guard < 10_000) {
      const symbol = symbols.next().value!;
      collection.feedFrame(sealedDataFrameBytes(22, seq++, symbol.data));
      guard++;
    }

    await waitUntilSettled(
      () =>
        verification.getState().status === "verified" ||
        verification.getState().status === "failed",
    );

    expect(verification.getState()).toEqual({
      status: "verified",
      hash: secondHash,
    });
  });

  it("notifies subscribers on reset", () => {
    const collection = createTransferCollection();
    const verification = createTransferVerification(collection);
    const seen: string[] = [];
    verification.subscribe((state) => seen.push(state.status));

    verification.reset();

    expect(seen).toEqual(["pending"]);
  });
});

/** Polls `predicate` until it returns true, yielding to the microtask/timer
 * queue between attempts, so `hashPayload`'s async `crypto.subtle.digest`
 * has a chance to resolve. Throws if `predicate` never becomes true within
 * a generous guard, so a real regression still fails fast instead of
 * hanging. */
async function waitUntilSettled(predicate: () => boolean): Promise<void> {
  for (let i = 0; i < 1000; i++) {
    if (predicate()) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  throw new Error("waitUntilSettled: predicate never became true");
}
