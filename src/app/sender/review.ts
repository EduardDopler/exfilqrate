// Sender payload review (see PRD "Sender Payload Review"; arc42
// 05_building_block_view.adoc — Sender Experience). Assembles the preflight
// summary shown before transmission starts: payload details, a fresh transfer
// ID, the protocol compatibility version, and the payload's SHA-256, computed
// asynchronously so the review can render immediately while the hash catches
// up. @see US-021

import { PROTOCOL_VERSION } from "../core/protocol";
import { hashPayload } from "../core/io";
import { generateTransferId } from "../core/state";
import type { Payload } from "./payload";

/** Whether the payload's SHA-256 digest is still being computed. @see US-021 */
export type HashStatus =
  | { readonly state: "computing" }
  | { readonly state: "ready"; readonly hash: string };

/** Preflight review snapshot shown before transmission starts. @see US-021 */
export interface PayloadReview {
  readonly payload: Payload;
  /** Fresh random transfer ID generated for this review. @see US-044 */
  readonly transferId: number;
  readonly protocolVersion: number;
  readonly hashStatus: HashStatus;
}

export type PayloadReviewListener = (review: PayloadReview) => void;

export interface PayloadReviewController {
  getState(): PayloadReview;
  /** Registers a listener called after every state change (e.g. when the
   * hash finishes computing). Returns an unsubscribe function. */
  subscribe(listener: PayloadReviewListener): () => void;
}

/**
 * Builds a payload review for `payload`: draws a fresh transfer ID
 * immediately (US-044) and starts hashing the payload in the background
 * (US-041), notifying subscribers once the digest resolves. When
 * `previousTransferId` is given (restarting after an abort, US-025), the new
 * ID is guaranteed to differ from it — not just overwhelmingly likely to —
 * so a receiver can reliably tell the restarted transfer apart from the one
 * before it. @see US-021
 */
export function createPayloadReview(
  payload: Payload,
  previousTransferId?: number,
): PayloadReviewController {
  let state: PayloadReview = {
    payload,
    transferId: generateTransferId(previousTransferId),
    protocolVersion: PROTOCOL_VERSION,
    hashStatus: { state: "computing" },
  };
  const listeners = new Set<PayloadReviewListener>();

  const notify = (): void => {
    for (const listener of listeners) {
      listener(state);
    }
  };

  void hashPayload(payload.bytes).then((hash) => {
    state = { ...state, hashStatus: { state: "ready", hash } };
    notify();
  });

  return {
    getState() {
      return state;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
