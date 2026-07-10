// Per-frame CRC-32 checksum: compute on seal, verify on receive.
// @see US-013 — "checksum computed over serialized frame bytes with the
// checksum field zeroed" (SI-1); corrupted frames are discarded silently, with
// no thrown error and no user-facing dialog (SYS-SI1-003).
import type { HeaderFrame } from "./header-frame";
import type { DataFrame } from "./data-frame";
import { serializeDataFrame, serializeHeaderFrame } from "./serialize";
import { crc32 } from "./crc32";
import { createLogger } from "../log";

const logger = createLogger("checksum");

export type Frame = HeaderFrame | DataFrame;

function computeChecksum(frame: Frame): number {
  // The checksum is always computed with `c` zeroed (SI-1) — the real value
  // is only ever written to the wire, never hashed over itself.
  const zeroed = { ...frame, c: 0 } as Frame;
  const bytes =
    zeroed.t === "H"
      ? serializeHeaderFrame(zeroed)
      : serializeDataFrame(zeroed);
  return crc32(bytes);
}

/** Returns a copy of `frame` with its checksum (`c`) set to the real CRC-32 of
 * its content. Call once, on the sender side, right before transmitting. */
export function sealFrame<F extends Frame>(frame: F): F {
  return { ...frame, c: computeChecksum(frame) };
}

/** Recomputes the CRC-32 over `frame`'s content and compares it to the
 * checksum it carries. */
export function verifyFrameChecksum(frame: Frame): boolean {
  return computeChecksum(frame) === frame.c;
}

export type ProcessFrameResult<F extends Frame> =
  { readonly accepted: true; readonly frame: F } | { readonly accepted: false };

/** Accepts a frame whose checksum matches its content for further handling, or
 * silently discards a corrupted frame: no exception, no dialog, reconstruction
 * progress is unaffected. @see US-013 */
export function processFrame<F extends Frame>(frame: F): ProcessFrameResult<F> {
  if (!verifyFrameChecksum(frame)) {
    logger.log("checksum-mismatch", { frameType: frame.t });
    return { accepted: false };
  }
  return { accepted: true, frame };
}
