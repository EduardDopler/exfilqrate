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
  PROTOCOL_VERSION,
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
 * The outcome of attempting to decode one barcode's bytes as a header
 * frame: `"valid"` for a structurally valid, checksum-verified,
 * protocol-compatible header; `"protocol-mismatch"` for one that is
 * otherwise valid but carries a different protocol version (US-051); or
 * `"invalid"` for anything else (garbage, a data frame, a corrupt
 * checksum, and so on). @see US-031, US-051
 */
export type HeaderDecodeOutcome =
  | { readonly kind: "valid"; readonly header: HeaderFrame }
  | { readonly kind: "invalid" }
  | {
      readonly kind: "protocol-mismatch";
      readonly senderVersion: number;
      readonly receiverVersion: number;
    };

/**
 * Decodes `bytes` and classifies the result (see {@link HeaderDecodeOutcome}).
 * The shared "is this even a usable header frame" gate reused by this
 * module's `decodeValidHeader`, `collection.ts`'s richer competing-transfer
 * handling (US-037), and `compatibility.ts`'s protocol-mismatch guidance
 * (US-051). @see US-031, US-051
 */
export function decodeHeaderCandidate(bytes: Uint8Array): HeaderDecodeOutcome {
  const candidate = decodeFrame(bytes);
  if (!candidate || candidate.t !== "H") {
    return { kind: "invalid" };
  }

  const processed = processFrame(candidate);
  if (!processed.accepted) {
    return { kind: "invalid" };
  }

  const validated = validateHeaderFrame(processed.frame);
  if (!validated.valid) {
    return { kind: "invalid" };
  }

  const header = validated.frame;
  if (!isProtocolVersionCompatible(header.v)) {
    return {
      kind: "protocol-mismatch",
      senderVersion: header.v,
      receiverVersion: PROTOCOL_VERSION,
    };
  }

  return { kind: "valid", header };
}

/**
 * Decodes `bytes` and returns a `HeaderFrame` only if it is structurally
 * valid, checksum-verified, and protocol-version-compatible — the shared
 * "is this even a usable header frame" gate reused by both this module's
 * own `feedFrame` and `collection.ts`'s richer competing-transfer handling
 * (US-037), which needs to inspect a header's transfer id itself rather
 * than have this module's own "ignore a different id" policy applied first.
 * A protocol-version mismatch is treated the same as any other invalid
 * header here (`undefined`) — `compatibility.ts` is the module responsible
 * for surfacing that specific case's guidance (US-051).
 * @see US-031, US-037
 */
export function decodeValidHeader(bytes: Uint8Array): HeaderFrame | undefined {
  const outcome = decodeHeaderCandidate(bytes);
  return outcome.kind === "valid" ? outcome.header : undefined;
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
