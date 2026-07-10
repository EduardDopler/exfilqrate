// Receiver payload verification (see arc42 05_building_block_view.adoc —
// Receiver Experience; supplementary-state-machines.adoc's ReceiveSession
// states `Reconstructing -> Verifying -> Verified | Failed`). Once transfer
// collection (US-032/US-037) reconstructs the full payload, this module
// recomputes its SHA-256 (reusing US-041's `hashPayload`) and compares it to
// the header's `h` field (US-011), reporting `VERIFIED` only on an exact
// match. Delivery actions (US-038/US-039/US-040) must gate on `status ===
// "verified"` — none exist yet, so this module only exposes the result.
// @see US-042

import { hashPayload } from "../core/io";
import { createLogger } from "../core/log";
import type { TransferCollection } from "./collection";

const logger = createLogger("verification");

/** Verification result for the current transfer, mirroring
 * `supplementary-state-machines.adoc`'s ReceiveSession states. `"pending"`
 * covers everything before collection reports `"complete"`; `"verifying"` is
 * the async gap while the digest is computing. @see US-042 */
export type VerificationState =
  | { readonly status: "pending" }
  | { readonly status: "verifying" }
  | { readonly status: "verified"; readonly hash: string }
  | { readonly status: "failed" };

export type VerificationListener = (state: VerificationState) => void;

export interface TransferVerification {
  getState(): VerificationState;
  subscribe(listener: VerificationListener): () => void;
  /**
   * Returns to `"pending"` and un-latches the one-shot completion guard, so
   * a subsequent transfer's completion is verified again from scratch —
   * without this, a stale `"verified"`/`"failed"` result would linger
   * forever once `collection` moved past `"complete"` on its own reset
   * (US-062).
   */
  reset(): void;
}

/**
 * Watches `collection` and, the moment it first reports `"complete"`,
 * recomputes the SHA-256 of the reconstructed bytes and compares it to the
 * header's hash. Reports `"verified"` (with the matching hash, for US-043's
 * reveal-and-copy detail) on an exact match, or `"failed"`
 * (`ERR_HASH_MISMATCH`) otherwise — never both, and only once per completed
 * transfer. @see US-042
 */
export function createTransferVerification(
  collection: TransferCollection,
): TransferVerification {
  let state: VerificationState = { status: "pending" };
  let started = false;
  const listeners = new Set<VerificationListener>();

  const notify = (): void => {
    for (const listener of listeners) {
      listener(state);
    }
  };

  const handleCollectionState = (
    collectionState: ReturnType<TransferCollection["getState"]>,
  ): void => {
    if (collectionState.status !== "complete" || started) {
      return;
    }
    started = true;
    state = { status: "verifying" };
    notify();

    void hashPayload(collectionState.payload).then((hash) => {
      const verified = hash === collectionState.header.h;
      logger.log(verified ? "verification-passed" : "verification-failed", {
        byteSize: collectionState.payload.byteLength,
      });
      state = verified ? { status: "verified", hash } : { status: "failed" };
      notify();
    });
  };

  // `collection.subscribe` only calls its listener on future notifications,
  // not retroactively — so a transfer that already completed before this
  // verification controller was created (e.g. created once up front, same
  // as `createProgressEstimator`) must be checked immediately too.
  handleCollectionState(collection.getState());
  collection.subscribe(handleCollectionState);

  return {
    getState() {
      return state;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    reset() {
      started = false;
      state = { status: "pending" };
      notify();
    },
  };
}
