// QR Matrix Translator (see arc42 05_building_block_view.adoc; US-002's
// decision to adopt `qrcode` as the encoder, `qr-scanner` as the decoder).
// Renders a protocol frame's serialized bytes as a QR code image, and
// reverses that transform on the receiving side. @see US-024, US-031
//
// `renderQrFrame` touches the DOM (the browser build of `qrcode` renders via
// an internal `<canvas>`), so per AGENTS.md it is exercised by Playwright,
// not Vitest — the same convention `core/media` and `core/pwa` already
// follow. `maxByteCapacity` only calls the library's `create` (the bit-matrix
// computation, not rendering), which needs no DOM in either the browser or
// Node build, so it is unit-tested directly.
//
// **Base64 transport encoding (US-031 finding):** `qr-scanner`'s public
// webcam API (and the browser's native `BarcodeDetector`) only ever returns
// a decoded *string*, never the QR code's raw underlying bytes — even
// though its bundled jsQR-derived decoder computes the raw bytes
// internally, `qr-scanner`'s worker only forwards the string it derived by
// running `decodeURIComponent` over the byte-mode payload (i.e. it assumes
// UTF-8). Arbitrary binary protocol frame bytes (CRC-32 checksums,
// fountain-coded payload data) are overwhelmingly unlikely to form valid
// UTF-8, so `decodeURIComponent` throws and the whole frame's text comes
// back empty — every data frame, and most header frames, would be
// unrecoverable. This is a hard platform/library constraint, not a
// tuning problem: neither `qr-scanner` nor the native `BarcodeDetector`
// exposes raw bytes through their public webcam-scanning API. The fix is to
// treat "logical frame bytes" (SI-1, compact binary, unaffected) and
// "optical transport encoding" (how those bytes survive the camera+string
// decode round trip) as separate concerns: `renderQrFrame` Base64-encodes
// the frame bytes into an ASCII string before handing them to `qrcode` (an
// ASCII string is always valid single-byte UTF-8, so it always round-trips
// exactly), and `decodeQrFrame` reverses it. This costs the ~33% Base64
// expansion SI-1's "Wire encoding" note originally hoped to avoid — but that
// note was about avoiding Base64-in-*JSON* overhead on top of the frame
// fields themselves, not about the physical optical channel's transport
// encoding, which is a different concern this finding revealed.
// `maxOpticalPayloadCapacity` reports the smaller, real number of logical
// frame bytes that fit once this expansion is accounted for; sender-side
// capacity clamps (`sender/broadcast.ts`, `sender/settings.ts`) use it
// instead of the raw `maxByteCapacity`.

import { create, toDataURL } from "qrcode";

/** QR error-correction level, matching the sender settings' `eccLevel`. */
export type QrErrorCorrectionLevel = "L" | "M" | "Q" | "H";

export interface QrRenderOptions {
  /** QR version (1-40) — the sender settings' `densityLevel`. */
  readonly version: number;
  readonly errorCorrectionLevel: QrErrorCorrectionLevel;
}

/**
 * Fixed pixel width every rendered QR code is rasterized at, regardless of
 * its version/module count or the CSS size it is later displayed at.
 * `qrcode`'s default rendering picks a pixel size from a small fixed
 * per-module scale, which for most versions is far smaller than a
 * comfortably scannable on-screen size — the CSS layer was then scaling
 * that small raster up, blurring it. Rendering at a single, generously
 * large, fixed resolution up front means the CSS layer only ever scales
 * *down* (or not at all), which — combined with `image-rendering:
 * pixelated` in the stylesheets — keeps every module's edges crisp at any
 * displayed size.
 */
const QR_RENDER_PIXEL_SIZE = 640;

/**
 * Encodes arbitrary bytes as a Base64 ASCII string. @see US-031
 */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

/**
 * Decodes a Base64 ASCII string back to its original bytes. @see US-031
 */
export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Renders `bytes` as a QR code, returning a PNG data URL suitable for an
 * `<img>` element. The bytes are Base64-encoded first (see the module doc
 * comment on why) and the resulting ASCII string is carried as an explicit
 * byte-mode segment, so the receiver's `decodeQrFrame` can reverse the exact
 * transform. @see US-024, US-031
 */
export function renderQrFrame(
  bytes: Uint8Array,
  options: QrRenderOptions,
): Promise<string> {
  const base64 = bytesToBase64(bytes);
  return toDataURL([{ mode: "byte", data: new TextEncoder().encode(base64) }], {
    version: options.version,
    errorCorrectionLevel: options.errorCorrectionLevel,
    width: QR_RENDER_PIXEL_SIZE,
  });
}

/**
 * Renders a plain ASCII `text` string as a QR code, returning a PNG data
 * URL. Unlike `renderQrFrame`, this does NOT Base64-encode first — it
 * exists for calibration's self-describing training frames (US-045), which
 * are already plain ASCII and carry no fountain-coded payload data, so
 * wrapping them in Base64 would only waste capacity for no reason.
 */
export function renderQrText(
  text: string,
  options: QrRenderOptions,
): Promise<string> {
  return toDataURL([{ mode: "byte", data: new TextEncoder().encode(text) }], {
    version: options.version,
    errorCorrectionLevel: options.errorCorrectionLevel,
    width: QR_RENDER_PIXEL_SIZE,
  });
}

/** Quiet-zone margin, in modules, drawn around a rasterized module matrix —
 * matches `qrcode`'s own default so a countdown bitmap sits in the broadcast
 * box with the same framing as the real QR frames rendered beside it. */
const MODULE_MATRIX_MARGIN = 4;

/**
 * Rasterizes an arbitrary dark/light module matrix to a black-on-white PNG
 * data URL, sized and quiet-zoned to match `renderQrFrame`'s output so the
 * result drops into the same `<img>` at the same scale. Unlike
 * `renderQrFrame`, this encodes no data and runs no QR generator — it simply
 * paints the given modules, so it can render QR-styled graphics (the
 * sender's 3-2-1 "get ready" countdown, `sender/countdown.ts`) that look
 * like a QR code but are not scannable. Touches the DOM (canvas), so it is
 * exercised by Playwright, not Vitest. @see US-024
 */
export function renderModuleMatrix(
  modules: readonly (readonly boolean[])[],
  options?: { readonly pixelSize?: number },
): string {
  const size = modules.length;
  const pixelSize = options?.pixelSize ?? QR_RENDER_PIXEL_SIZE;
  const totalModules = size + MODULE_MATRIX_MARGIN * 2;

  const canvas = document.createElement("canvas");
  canvas.width = pixelSize;
  canvas.height = pixelSize;
  const context = canvas.getContext("2d");
  if (!context) {
    return "";
  }

  const scale = pixelSize / totalModules;
  const at = (module: number): number => Math.round(module * scale);

  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, pixelSize, pixelSize);
  context.fillStyle = "#000000";

  for (let row = 0; row < size; row++) {
    const moduleRow = modules[row];
    if (!moduleRow) {
      continue;
    }
    for (let col = 0; col < size; col++) {
      if (!moduleRow[col]) {
        continue;
      }
      const x = at(col + MODULE_MATRIX_MARGIN);
      const y = at(row + MODULE_MATRIX_MARGIN);
      // Draw each module edge-to-edge with the next so no seams appear
      // between adjacent dark modules at any pixel size.
      context.fillRect(
        x,
        y,
        at(col + MODULE_MATRIX_MARGIN + 1) - x,
        at(row + MODULE_MATRIX_MARGIN + 1) - y,
      );
    }
  }

  return canvas.toDataURL("image/png");
}

/**
 * Reverses `renderQrFrame`'s Base64 transport encoding on a string decoded
 * by `qr-scanner`. Returns `undefined` rather than throwing when `text` is
 * not valid Base64 (e.g. an unrelated barcode was scanned). @see US-031
 */
export function decodeQrFrame(text: string): Uint8Array | undefined {
  try {
    return base64ToBytes(text);
  } catch {
    return undefined;
  }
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

/**
 * Returns the largest number of *logical protocol frame* bytes that fit at
 * `version`/`errorCorrectionLevel` once Base64 transport encoding (see the
 * module doc comment) is accounted for — the number sender-side capacity
 * clamps must use instead of the raw `maxByteCapacity`, since every frame
 * byte actually costs 4/3 QR byte-mode bytes on the wire.
 *
 * Base64 rounds its output up to the next multiple of 4 characters (its
 * padding/block scheme), so the exact largest `n` with
 * `4 * ceil(n / 3) <= rawCapacity` is `3 * floor(rawCapacity / 4)` — *not*
 * `floor(rawCapacity / 4 * 3)`, which rounds the wrong way and can overstate
 * capacity by up to 2 bytes, silently overflowing the real QR code (found
 * as a real failure while implementing US-031: it broke every data frame
 * for the Balanced preset).
 * @see US-031
 */
export function maxOpticalPayloadCapacity(
  version: number,
  errorCorrectionLevel: QrErrorCorrectionLevel,
): number {
  const rawCapacity = maxByteCapacity(version, errorCorrectionLevel);
  return Math.floor(rawCapacity / 4) * 3;
}
