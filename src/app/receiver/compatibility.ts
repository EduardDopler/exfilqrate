// Protocol compatibility guidance (see system-use-cases.adoc SI-6
// `SYS-SI6-002`, SI-1 `SYS-SI1-004`, use-case-uc-10 BR-002). Surfaces a
// clear explanation the moment the receiver reads a structurally valid,
// checksum-verified header carrying a protocol version that does not match
// its own — independent of `detection.ts`/`collection.ts`'s own state
// machines, which already (and correctly) never begin collecting from such
// a header on their own; this module's only job is to explain *why*.
// @see US-051

import { decodeHeaderCandidate } from "./detection";
import { createLogger } from "../core/log";

const logger = createLogger("protocol");

export type ProtocolCompatibilityState =
  | { readonly status: "compatible" }
  | {
      readonly status: "blocked";
      readonly senderVersion: number;
      readonly receiverVersion: number;
    };

export type ProtocolCompatibilityListener = (
  state: ProtocolCompatibilityState,
) => void;

export interface ProtocolCompatibility {
  getState(): ProtocolCompatibilityState;
  subscribe(listener: ProtocolCompatibilityListener): () => void;
  /**
   * Feeds one decoded barcode's raw bytes. A no-op for anything that is
   * not a structurally valid, checksum-verified header frame (garbage,
   * data frames, and corrupt checksums are silently ignored, matching
   * `decodeValidHeader`'s own "never throw on noise" contract). A header
   * whose protocol version disagrees with the receiver's own moves this to
   * `"blocked"`; a later, compatible header moves it back to
   * `"compatible"` so one earlier stray mismatch never masks a real,
   * working sender. @see US-051
   */
  feedFrame(bytes: Uint8Array): void;
  /** Returns to `"compatible"`, discarding any observed mismatch — a fresh
   * transfer must not keep reporting a previous transfer's blocked state
   * (US-062). */
  reset(): void;
}

/**
 * Creates a protocol-compatibility guard: starts `"compatible"`, and moves
 * to `"blocked"` (carrying both observed protocol versions) the first time
 * a version-mismatched header is decoded. @see US-051
 */
export function createProtocolCompatibility(): ProtocolCompatibility {
  let state: ProtocolCompatibilityState = { status: "compatible" };
  const listeners = new Set<ProtocolCompatibilityListener>();

  const notify = (): void => {
    for (const listener of listeners) {
      listener(state);
    }
  };

  return {
    getState() {
      return state;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    feedFrame(bytes) {
      const outcome = decodeHeaderCandidate(bytes);
      if (outcome.kind === "invalid") {
        return;
      }

      const next: ProtocolCompatibilityState =
        outcome.kind === "protocol-mismatch"
          ? {
              status: "blocked",
              senderVersion: outcome.senderVersion,
              receiverVersion: outcome.receiverVersion,
            }
          : { status: "compatible" };

      if (
        next.status === state.status &&
        (next.status !== "blocked" ||
          (state.status === "blocked" &&
            next.senderVersion === state.senderVersion &&
            next.receiverVersion === state.receiverVersion))
      ) {
        return;
      }

      state = next;
      if (next.status === "blocked") {
        logger.log("protocol-version-mismatch", {
          senderVersion: next.senderVersion,
          receiverVersion: next.receiverVersion,
        });
      }
      notify();
    },
    reset() {
      state = { status: "compatible" };
      notify();
    },
  };
}
