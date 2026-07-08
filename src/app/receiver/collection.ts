// Payload collection (see arc42 05_building_block_view.adoc — Receiver
// Experience; SI-1; system-use-cases.adoc UC-06 main success scenario).
// Wraps `detection.ts`'s header detection with a fountain decoder (US-017)
// so a receiver reconstructs the full payload from whatever data frames it
// happens to collect — including a receiver that starts collecting only
// after the sender has already been streaming for a while (late join,
// US-032). Late join needs no special handling: this module only ever
// starts decoding *after* a header is detected, so by construction it can
// never depend on frames from before that point, and the fountain codec
// itself already tolerates missing, duplicate, and out-of-order symbols
// (US-017). @see US-032

import {
  buildSymbolFromFrame,
  createFountainDecoder,
  type FountainDecoder,
  type ProgressSnapshot,
} from "../core/codec/erasure";
import {
  decodeFrame,
  processFrame,
  validateDataFrame,
  type HeaderFrame,
} from "../core/protocol";
import { createTransferDetection } from "./detection";

export type TransferCollectionState =
  | { readonly status: "waiting" }
  | { readonly status: "collecting"; readonly header: HeaderFrame }
  | {
      readonly status: "complete";
      readonly header: HeaderFrame;
      readonly payload: Uint8Array;
    };

export type TransferCollectionListener = (
  state: TransferCollectionState,
) => void;

export interface TransferCollection {
  getState(): TransferCollectionState;
  subscribe(listener: TransferCollectionListener): () => void;
  /** Reports current decoding progress (US-018, US-033); `{fraction: 0,
   * origins: []}` before collection has started. */
  getProgress(): ProgressSnapshot;
  /**
   * Feeds one decoded barcode's raw bytes (already reversed from the QR
   * optical transport encoding). Header frames are handled via the internal
   * `TransferDetection`; data frames are only ever collected once a header
   * has been detected, and only when they belong to the detected transfer.
   * Notifies subscribers on every accepted data frame, not just on a state
   * transition, so a progress bar can track incremental gains (US-033).
   * @see US-032
   */
  feedFrame(bytes: Uint8Array): void;
}

/**
 * Creates a transfer collector: starts `"waiting"`, moves to `"collecting"`
 * the moment a header is detected (US-031), and moves to `"complete"` once
 * enough data frames have been collected to reconstruct the full payload
 * (US-017). @see US-032
 */
export function createTransferCollection(): TransferCollection {
  const detection = createTransferDetection();
  let decoder: FountainDecoder | undefined;
  let state: TransferCollectionState = { status: "waiting" };
  const listeners = new Set<TransferCollectionListener>();

  const notify = (): void => {
    for (const listener of listeners) {
      listener(state);
    }
  };

  detection.subscribe((detectionState) => {
    if (detectionState.status === "detected" && state.status === "waiting") {
      decoder = createFountainDecoder();
      state = { status: "collecting", header: detectionState.header };
      notify();
    }
  });

  return {
    getState() {
      return state;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getProgress() {
      return decoder?.progress() ?? { fraction: 0, origins: [] };
    },
    feedFrame(bytes) {
      detection.feedFrame(bytes);
      if (state.status !== "collecting" || !decoder) {
        return;
      }

      const candidate = decodeFrame(bytes);
      if (!candidate || candidate.t !== "D") {
        return;
      }

      const processed = processFrame(candidate);
      if (!processed.accepted) {
        return;
      }

      const validated = validateDataFrame(processed.frame, state.header.id);
      if (!validated.valid) {
        return;
      }

      const symbol = buildSymbolFromFrame(
        validated.frame.ix,
        validated.frame.d,
        state.header.sym,
        state.header.sz,
      );
      const result = decoder.decodeSymbol(symbol);
      if (result.complete) {
        state = {
          status: "complete",
          header: state.header,
          payload: result.payload,
        };
      }
      // Notify on every accepted symbol, not just on the completion
      // transition, so a progress bar can track incremental gains (US-033).
      notify();
    },
  };
}
