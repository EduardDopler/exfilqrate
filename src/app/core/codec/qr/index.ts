// QR Matrix Translator (see arc42 05_building_block_view.adoc; US-002's
// decision to adopt `qrcode` as the encoder). Renders a protocol frame's
// exact serialized bytes as a QR code image, using an explicit byte-mode
// segment (not a plain string) so the library never reinterprets the bytes
// as UTF-8 text — arbitrary binary frame data must survive untouched.
// @see US-024
//
// This module touches the DOM (the browser build of `qrcode` renders via an
// internal `<canvas>`), so per AGENTS.md it is exercised by Playwright, not
// Vitest — the same convention `core/media` and `core/pwa` already follow.

import { toDataURL } from "qrcode";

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
