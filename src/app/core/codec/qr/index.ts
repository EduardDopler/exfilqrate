// QR Matrix Translator (see arc42 05_building_block_view.adoc; US-002's
// decision to adopt `qrcode` as the encoder). Renders a protocol frame's
// exact serialized bytes as a QR code image, using an explicit byte-mode
// segment (not a plain string) so the library never reinterprets the bytes
// as UTF-8 text — arbitrary binary frame data must survive untouched.
// @see US-024
//
// `renderQrFrame` touches the DOM (the browser build of `qrcode` renders via
// an internal `<canvas>`), so per AGENTS.md it is exercised by Playwright,
// not Vitest — the same convention `core/media` and `core/pwa` already
// follow. `maxByteCapacity` only calls the library's `create` (the bit-matrix
// computation, not rendering), which needs no DOM in either the browser or
// Node build, so it is unit-tested directly.

import { create, toDataURL } from "qrcode";

/** QR error-correction level, matching the sender settings' `eccLevel`. */
export type QrErrorCorrectionLevel = "L" | "M" | "Q" | "H";

export interface QrRenderOptions {
  /** QR version (1-40) — the sender settings' `densityLevel`. */
  readonly version: number;
  readonly errorCorrectionLevel: QrErrorCorrectionLevel;
}

/**
 * Renders `bytes` as a QR code, returning a PNG data URL suitable for an
 * `<img>` element. Encodes as a single explicit byte-mode segment so the
 * exact bytes are preserved (no text/encoding reinterpretation). @see US-024
 */
export function renderQrFrame(
  bytes: Uint8Array,
  options: QrRenderOptions,
): Promise<string> {
  return toDataURL([{ mode: "byte", data: bytes }], {
    version: options.version,
    errorCorrectionLevel: options.errorCorrectionLevel,
  });
}

const capacityCache = new Map<string, number>();

/**
 * Returns the largest number of raw bytes that fit in a single byte-mode QR
 * code at `version`/`errorCorrectionLevel`, measured directly against the
 * real `qrcode` library rather than a hand-maintained table (binary search,
 * cached per version/ECC pair since there are only 160 combinations).
 *
 * Exists so the broadcast loop can clamp its fountain-codec symbol size to
 * what the *actually selected* QR settings can hold: a manual combination
 * such as a low density level with an unrelated chunk size would otherwise
 * make every data frame too big to encode, silently dropping all of them
 * and leaving only the (unchanging) header frame to render on repeat — see
 * the bug this was found fixing in US-024's ticket notes. @see US-024
 */
export function maxByteCapacity(
  version: number,
  errorCorrectionLevel: QrErrorCorrectionLevel,
): number {
  const key = `${version}:${errorCorrectionLevel}`;
  const cached = capacityCache.get(key);
  if (cached !== undefined) {
    return cached;
  }

  let low = 0;
  let high = 3000;
  let best = 0;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    try {
      create([{ mode: "byte", data: new Uint8Array(mid) }], {
        version,
        errorCorrectionLevel,
      });
      best = mid;
      low = mid + 1;
    } catch {
      high = mid - 1;
    }
  }

  capacityCache.set(key, best);
  return best;
}
