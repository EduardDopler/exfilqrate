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
import { decodeVerifiedText, suggestedFileName } from "./delivery";

// US-053: Automated pipeline tests. Individual modules (collection.ts,
// verification.ts, delivery.ts) already have thorough unit coverage of their
// own logic in isolation, but every existing full header-to-verified
// round-trip fixture (collection.test.ts, verification.test.ts) happens to
// use a text payload — there was no equivalent end-to-end fixture proving
// the same pipeline for a *file* payload (distinct `pt`, `n`/`m` header
// metadata, and binary — not UTF-8-decodable — bytes). This file closes
// that gap and doubles as the audit trail for the ticket's "covers text
// transfer, file transfer" acceptance criterion; the other bulleted
// scenarios (progress grid, hash mismatch, protocol mismatch,
// missing/duplicate/out-of-order symbols, restart with a new transfer ID,
// New Transfer reset, reload/PWA reset, calibration storage/expiry) already
// have dedicated coverage elsewhere, referenced in this ticket's Analysis.

function sealedHeaderBytes(fields: {
  id: number;
  pt: "text" | "file";
  sz: number;
  sym: number;
  symSz: number;
  hash: string;
  n?: string;
  m?: string;
}): Uint8Array {
  return serializeHeaderFrame(
    sealFrame(
      buildHeaderFrame({
        v: PROTOCOL_VERSION,
        id: fields.id,
        pt: fields.pt,
        sz: fields.sz,
        sym: fields.sym,
        symSz: fields.symSz,
        h: fields.hash,
        fps: 10,
        ecc: "M",
        n: fields.n,
        m: fields.m,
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

/** Polls until `verification` settles into a terminal state, yielding to the
 * timer queue between attempts so `hashPayload`'s async `crypto.subtle.digest`
 * has a chance to resolve (same pattern as verification.test.ts). */
async function waitUntilVerified(
  verification: ReturnType<typeof createTransferVerification>,
): Promise<void> {
  for (let i = 0; i < 1000; i++) {
    const status = verification.getState().status;
    if (status === "verified" || status === "failed") {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  throw new Error("waitUntilVerified: verification never settled");
}

describe("full receiver pipeline — text payload", () => {
  it("collects, verifies, and decodes an exact UTF-8 round trip", async () => {
    const original =
      "The quick brown fox jumps over the lazy dog.\r\nSecond line.\n";
    const payload = new TextEncoder().encode(original);
    const hash = await hashPayload(payload);
    const symbolSize = 16;
    const symbols = encode(payload, symbolSize);
    const k = Math.ceil(payload.length / symbolSize);

    const collection = createTransferCollection();
    const verification = createTransferVerification(collection);

    collection.feedFrame(
      sealedHeaderBytes({
        id: 101,
        pt: "text",
        sz: payload.length,
        sym: k,
        symSz: symbolSize,
        hash,
      }),
    );

    let seq = 0;
    let guard = 0;
    while (collection.getState().status !== "complete" && guard < 10_000) {
      const symbol = symbols.next().value!;
      collection.feedFrame(sealedDataFrameBytes(101, seq++, symbol.data));
      guard++;
    }

    await waitUntilVerified(verification);

    const collectionState = collection.getState();
    const verificationState = verification.getState();
    expect(collectionState.status).toBe("complete");
    expect(verificationState.status).toBe("verified");
    if (collectionState.status !== "complete") {
      throw new Error("expected collection to complete");
    }
    expect(decodeVerifiedText(collectionState.payload)).toBe(original);
  });
});

describe("full receiver pipeline — file payload", () => {
  it("collects, verifies, and names a binary (non-UTF-8) file round trip", async () => {
    // Deliberately includes bytes (0x00, 0xff, lone continuation bytes)
    // that are not valid UTF-8, proving the pipeline never assumes text.
    const payload = new Uint8Array(600);
    for (let i = 0; i < payload.length; i++) {
      payload[i] = (i * 37 + 0xff) % 256;
    }
    const hash = await hashPayload(payload);
    const symbolSize = 32;
    const symbols = encode(payload, symbolSize);
    const k = Math.ceil(payload.length / symbolSize);

    const collection = createTransferCollection();
    const verification = createTransferVerification(collection);

    collection.feedFrame(
      sealedHeaderBytes({
        id: 102,
        pt: "file",
        sz: payload.length,
        sym: k,
        symSz: symbolSize,
        hash,
        n: "report:final*.bin",
        m: "application/octet-stream",
      }),
    );

    let seq = 0;
    let guard = 0;
    while (collection.getState().status !== "complete" && guard < 10_000) {
      const symbol = symbols.next().value!;
      collection.feedFrame(sealedDataFrameBytes(102, seq++, symbol.data));
      guard++;
    }

    await waitUntilVerified(verification);

    const collectionState = collection.getState();
    const verificationState = verification.getState();
    expect(collectionState.status).toBe("complete");
    expect(verificationState.status).toBe("verified");
    if (collectionState.status !== "complete") {
      throw new Error("expected collection to complete");
    }
    expect(collectionState.payload).toEqual(payload);
    expect(collectionState.header.pt).toBe("file");
    expect(suggestedFileName(collectionState.header.n)).toBe(
      "report-final-.bin",
    );
  });
});
