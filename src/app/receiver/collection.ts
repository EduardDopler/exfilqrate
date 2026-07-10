// Payload collection (see arc42 05_building_block_view.adoc — Receiver
// Experience; SI-1; system-use-cases.adoc UC-06/UC-07 main success
// scenarios). Wraps `detection.ts`'s header detection with a fountain
// decoder (US-017) so a receiver reconstructs the full payload from
// whatever data frames it happens to collect — including a receiver that
// starts collecting only after the sender has already been streaming for a
// while (late join, US-032). Late join needs no special handling: this
// module only ever starts decoding *after* a header is detected, so by
// construction it can never depend on frames from before that point, and
// the fountain codec itself already tolerates missing, duplicate, and
// out-of-order symbols (US-017). @see US-032
//
// Also resolves competing-transfer conflicts (US-037, UC-07): a handful of
// intermittent frames from a different transfer id are ignored outright,
// but once more than `FOREIGN_FRAME_THRESHOLD` frames in a row belong to a
// *different*, fully-identified (header seen) transfer, collection pauses
// in a `"conflict"` state until the caller resolves it (continue the
// current transfer, or switch to the foreign one, setting current progress
// aside rather than corrupting it).

import {
  buildSymbolFromFrame,
  createFountainDecoder,
  symbolIndicesForSequence,
  type FountainDecoder,
  type ProgressSnapshot,
} from "../core/codec/erasure";
import {
  decodeFrame,
  processFrame,
  validateDataFrame,
  type HeaderFrame,
} from "../core/protocol";
import { decodeValidHeader } from "./detection";
import { buildPartialTextPreview } from "./partial-text";

/** More than this many consecutive frames from a different, fully
 * identified transfer trigger a competing-transfer conflict (system use
 * cases' "more than 3 consecutive frames", UC-07). @see US-037 */
const FOREIGN_FRAME_THRESHOLD = 3;

export type TransferCollectionState =
  | { readonly status: "waiting" }
  | { readonly status: "collecting"; readonly header: HeaderFrame }
  | {
      readonly status: "conflict";
      readonly header: HeaderFrame;
      readonly foreignHeader: HeaderFrame;
    }
  | {
      readonly status: "complete";
      readonly header: HeaderFrame;
      readonly payload: Uint8Array;
    };

export type TransferCollectionListener = (
  state: TransferCollectionState,
) => void;

export type CompetingTransferChoice = "continue" | "switch";

export interface TransferCollection {
  getState(): TransferCollectionState;
  subscribe(listener: TransferCollectionListener): () => void;
  /** Reports current decoding progress (US-018, US-033); `{fraction: 0,
   * origins: []}` before collection has started. */
  getProgress(): ProgressSnapshot;
  /**
   * Returns a provisional preview of the payload as text, with a
   * placeholder run standing in for each still-missing byte range.
   * `undefined` before a transfer is detected, or when the detected
   * payload type is not `"text"` (US-036's progress grid covers file
   * payloads instead). Once `"complete"`, returns the exact, final text
   * (still unverified until the caller separately checks the SHA-256 hash,
   * US-041/US-042 — this preview is never itself a verification signal).
   * @see US-035
   */
  getPartialText(): string | undefined;
  /**
   * Feeds one decoded barcode's raw bytes (already reversed from the QR
   * optical transport encoding). Data frames are only ever collected once a
   * header has been detected. Notifies subscribers on every accepted data
   * frame, not just on a state transition, so a progress bar can track
   * incremental gains (US-033). @see US-032
   */
  feedFrame(bytes: Uint8Array): void;
  /**
   * Resolves a `"conflict"` state (US-037): `"continue"` keeps the current
   * transfer's progress intact and resumes collecting it, ignoring the
   * foreign transfer; `"switch"` sets the current progress aside and starts
   * collecting the foreign transfer instead, under its own header. A no-op
   * when not currently in `"conflict"`.
   */
  resolveConflict(choice: CompetingTransferChoice): void;
  /**
   * Discards any in-progress or completed reconstruction and returns to
   * `"waiting"`, as if nothing had ever been collected — the receiver
   * counterpart of choosing New Transfer, which must never leave a
   * previous transfer's payload or progress on screen (US-062).
   */
  reset(): void;
  /**
   * Count of data frames successfully decoded (accepted into the fountain
   * decoder) for the current transfer — every accepted frame counts, not
   * only ones that reduced the missing-symbol count, matching "successfully
   * decoded symbols per second" (US-064). Resets to `0` whenever a new
   * transfer begins collecting (including after `reset()`).
   */
  getDecodedFrameCount(): number;
}

/**
 * Creates a transfer collector: starts `"waiting"`, moves to `"collecting"`
 * the moment a header is detected (US-031), and moves to `"complete"` once
 * enough data frames have been collected to reconstruct the full payload
 * (US-017). @see US-032, US-037
 */
export function createTransferCollection(): TransferCollection {
  let decoder: FountainDecoder | undefined;
  let state: TransferCollectionState = { status: "waiting" };
  let foreignId: number | undefined;
  let foreignCount = 0;
  let foreignHeader: HeaderFrame | undefined;
  let decodedFrameCount = 0;
  const listeners = new Set<TransferCollectionListener>();

  const notify = (): void => {
    for (const listener of listeners) {
      listener(state);
    }
  };

  const resetForeignTracking = (): void => {
    foreignId = undefined;
    foreignCount = 0;
    foreignHeader = undefined;
  };

  const beginCollecting = (header: HeaderFrame): void => {
    decoder = createFountainDecoder();
    state = { status: "collecting", header };
    decodedFrameCount = 0;
    resetForeignTracking();
  };

  /** Records one frame carrying a different transfer id than the one
   * currently being collected, and raises a `"conflict"` once sustained.
   * @see US-037 */
  const trackForeignFrame = (id: number, header?: HeaderFrame): void => {
    if (foreignId !== id) {
      foreignId = id;
      foreignCount = 0;
      foreignHeader = undefined;
    }
    foreignCount += 1;
    if (header) {
      foreignHeader = header;
    }

    if (
      state.status === "collecting" &&
      foreignCount > FOREIGN_FRAME_THRESHOLD &&
      foreignHeader
    ) {
      state = {
        status: "conflict",
        header: state.header,
        foreignHeader,
      };
      notify();
    }
  };

  const handleHeader = (header: HeaderFrame): void => {
    if (state.status === "waiting") {
      beginCollecting(header);
      notify();
      return;
    }
    if (state.status !== "collecting") {
      return; // "conflict" (awaiting resolution) or "complete": ignore.
    }
    if (header.id === state.header.id) {
      resetForeignTracking();
      return;
    }
    trackForeignFrame(header.id, header);
  };

  const handleDataFrame = (bytes: Uint8Array): void => {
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
    const validated = validateDataFrame(processed.frame);
    if (!validated.valid) {
      return;
    }

    const frame = validated.frame;
    if (frame.id !== state.header.id) {
      trackForeignFrame(frame.id);
      return;
    }

    resetForeignTracking();
    const indices = symbolIndicesForSequence(frame.seq, state.header.sym);
    const symbol = buildSymbolFromFrame(
      indices,
      frame.d,
      state.header.sym,
      state.header.sz,
    );
    const result = decoder.decodeSymbol(symbol);
    decodedFrameCount++;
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
  };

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
    getPartialText() {
      if (state.status === "waiting") {
        return undefined;
      }
      if (state.status === "complete") {
        return state.header.pt === "text"
          ? new TextDecoder().decode(state.payload)
          : undefined;
      }
      if (state.header.pt !== "text" || !decoder) {
        return undefined;
      }
      return buildPartialTextPreview(
        decoder.partialData(),
        state.header.sz,
        state.header.symSz,
      );
    },
    feedFrame(bytes) {
      const header = decodeValidHeader(bytes);
      if (header) {
        handleHeader(header);
        return;
      }
      handleDataFrame(bytes);
    },
    resolveConflict(choice) {
      if (state.status !== "conflict") {
        return;
      }
      if (choice === "switch") {
        beginCollecting(state.foreignHeader);
      } else {
        state = { status: "collecting", header: state.header };
        resetForeignTracking();
      }
      notify();
    },
    reset() {
      decoder = undefined;
      state = { status: "waiting" };
      decodedFrameCount = 0;
      resetForeignTracking();
      notify();
    },
    getDecodedFrameCount() {
      return decodedFrameCount;
    },
  };
}
