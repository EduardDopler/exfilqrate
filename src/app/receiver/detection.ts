// Transfer detection (see arc42 05_building_block_view.adoc — Receiver
// Experience; SI-1 SYS-SI1-003; system-use-cases.adoc UC-04/UC-05 main
// success scenario steps 4-5). Collection begins automatically as soon as a
// compatible, checksum-valid header frame is decoded — no accept step — and
// the transfer's metadata is shown from that header. Logic only; DOM wiring
// lives in `ui/detection-panel.ts` and the camera/scan loop in
// `ui/screen.ts`. @see US-031

import {
  decodeFrame,
  isProtocolVersionCompatible,
  processFrame,
  validateHeaderFrame,
  type HeaderFrame,
} from "../core/protocol";

export type TransferDetectionState =
  | { readonly status: "waiting" }
  | { readonly status: "detected"; readonly header: HeaderFrame };

export type TransferDetectionListener = (state: TransferDetectionState) => void;

export interface TransferDetection {
  getState(): TransferDetectionState;
  subscribe(listener: TransferDetectionListener): () => void;
  /**
   * Feeds one decoded barcode's raw bytes (already reversed from the QR
   * optical transport encoding, see `core/codec/qr`'s `decodeQrFrame`).
   * Ignores anything that is not a structurally valid, checksum-verified,
   * protocol-version-compatible header frame — a noisy camera feed will
   * regularly decode unrelated or corrupted content, and that must never
   * throw or disrupt an already-detected transfer. @see US-031
   */
  feedFrame(bytes: Uint8Array): void;
}

/**
 * Decodes `bytes` and returns a `HeaderFrame` only if it is structurally
 * valid, checksum-verified, and protocol-version-compatible — the shared
 * "is this even a usable header frame" gate reused by both this module's
 * own `feedFrame` and `collection.ts`'s richer competing-transfer handling
 * (US-037), which needs to inspect a header's transfer id itself rather
 * than have this module's own "ignore a different id" policy applied first.
 * @see US-031, US-037
 */
export function decodeValidHeader(bytes: Uint8Array): HeaderFrame | undefined {
  const candidate = decodeFrame(bytes);
  if (!candidate || candidate.t !== "H") {
    return undefined;
  }

  const processed = processFrame(candidate);
  if (!processed.accepted) {
    return undefined;
  }

  const validated = validateHeaderFrame(processed.frame);
  if (!validated.valid) {
    return undefined;
  }

  const header = validated.frame;
  if (!isProtocolVersionCompatible(header.v)) {
    return undefined;
  }

  return header;
}

/**
 * Creates a transfer detector: starts `"waiting"`, and moves to
 * `"detected"` the first time a compatible header frame is decoded. Once
 * detected, later header frames for the *same* transfer id are accepted
 * silently (no state change, no re-render); a header frame for a
 * *different* transfer id is out of this ticket's scope (US-037 resolves
 * competing-transfer conflicts) and is ignored here, so an established
 * transfer's displayed metadata is never clobbered by a stray frame.
 * @see US-031
 */
export function createTransferDetection(): TransferDetection {
  let state: TransferDetectionState = { status: "waiting" };
  const listeners = new Set<TransferDetectionListener>();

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
      const header = decodeValidHeader(bytes);
      if (!header) {
        return;
      }

      if (state.status === "detected" && state.header.id !== header.id) {
        return;
      }

      state = { status: "detected", header };
      notify();
    },
  };
}
