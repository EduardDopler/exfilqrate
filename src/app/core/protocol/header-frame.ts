// Header frame schema (see SI-1 in system-use-cases.adoc). @see US-011
//
// The field set below is normative; the wire serialization is provisional
// (SI-1 "Conventions and Provisional Values") and is fixed only where a real
// checksum needs concrete bytes to hash over (US-013).

/** Payload carried by a transfer: free-form text or a single file. */
export type PayloadType = "text" | "file";

/** QR error-correction level, per SI-1's header frame table. */
export type EccLevel = "L" | "M" | "Q" | "H";

/** A header frame: repeats throughout the stream so any receiver, including a
 * late joiner, can read complete transfer metadata without a back-channel. */
export interface HeaderFrame {
  /** Frame type discriminator. */
  readonly t: "H";
  /** Protocol version. */
  readonly v: number;
  /** Random unsigned 32-bit transfer identifier. */
  readonly id: number;
  /** Whether the payload is free-form text or a file. */
  readonly pt: PayloadType;
  /** Payload size in bytes. */
  readonly sz: number;
  /** File name; present when `pt === "file"`. */
  readonly n?: string;
  /** MIME type; present when `pt === "file"` and known. */
  readonly m?: string;
  /** Total source symbols (`K`) computed by the erasure coder. */
  readonly sym: number;
  /** Symbol size (`L`) in bytes. */
  readonly symSz: number;
  /** Full payload SHA-256 hash, 64-character lowercase hex. */
  readonly h: string;
  /** Selected sender frame rate, in frames per second. */
  readonly fps: number;
  /** Selected QR error-correction level. */
  readonly ecc: EccLevel;
  /** Unsigned 32-bit CRC-32 checksum, computed with this field zeroed. */
  readonly c: number;
}

/** Fields the sender supplies to build a header frame. `t` and `c` are set by
 * `buildHeaderFrame` and `sealFrame` (US-013) respectively. */
export type HeaderFrameFields = Omit<HeaderFrame, "t" | "c">;

/** Builds a header frame from trusted, already-validated sender-side fields.
 * The checksum starts at `0`; sealing it with the real CRC-32 is US-013's
 * concern. @see US-011 */
export function buildHeaderFrame(fields: HeaderFrameFields): HeaderFrame {
  return { t: "H", ...fields, c: 0 };
}

export type HeaderFrameValidationResult =
  | { readonly valid: true; readonly frame: HeaderFrame }
  | { readonly valid: false; readonly errors: readonly string[] };

const ECC_LEVELS: readonly EccLevel[] = ["L", "M", "Q", "H"];
const SHA256_HEX = /^[0-9a-f]{64}$/;

function isInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value);
}

function isIntegerInRange(value: unknown, min: number, max: number): boolean {
  return isInteger(value) && value >= min && value <= max;
}

/** Validates a decoded, untrusted candidate against the header frame schema.
 * Structural only: field presence, type, and range (SI-1's field table).
 * Exact protocol-version compatibility against the receiver's own version is
 * out of scope here — see `isProtocolVersionCompatible` (US-015). @see US-011 */
export function validateHeaderFrame(
  candidate: unknown,
): HeaderFrameValidationResult {
  const errors: string[] = [];

  if (typeof candidate !== "object" || candidate === null) {
    return { valid: false, errors: ["header frame must be an object"] };
  }

  const frame = candidate as Record<string, unknown>;

  if (frame.t !== "H") {
    errors.push('frame type "t" must be "H"');
  }
  if (!isInteger(frame.v) || (frame.v as number) < 0) {
    errors.push('protocol version "v" must be a non-negative integer');
  }
  if (!isIntegerInRange(frame.id, 1, 4294967295)) {
    errors.push('transfer id "id" must be an integer in [1, 4294967295]');
  }
  if (frame.pt !== "text" && frame.pt !== "file") {
    errors.push('payload type "pt" must be "text" or "file"');
  }
  if (!isIntegerInRange(frame.sz, 1, 10485760)) {
    errors.push('payload size "sz" must be an integer in [1, 10485760]');
  }
  if (frame.pt === "file" && typeof frame.n !== "string") {
    errors.push('file name "n" is required when "pt" is "file"');
  }
  if (
    frame.n !== undefined &&
    typeof frame.n === "string" &&
    frame.n.length > 255
  ) {
    errors.push('file name "n" must be at most 255 characters');
  }
  if (frame.m !== undefined && typeof frame.m !== "string") {
    errors.push('MIME type "m" must be a string when present');
  }
  if (!isIntegerInRange(frame.sym, 1, 65535)) {
    errors.push('source symbol count "sym" must be an integer in [1, 65535]');
  }
  if (!isIntegerInRange(frame.symSz, 16, 512)) {
    errors.push('symbol size "symSz" must be an integer in [16, 512]');
  }
  if (typeof frame.h !== "string" || !SHA256_HEX.test(frame.h)) {
    errors.push('hash "h" must be a 64-character lowercase hex string');
  }
  if (!isIntegerInRange(frame.fps, 1, 30)) {
    errors.push('frame rate "fps" must be an integer in [1, 30]');
  }
  if (!ECC_LEVELS.includes(frame.ecc as EccLevel)) {
    errors.push('ECC level "ecc" must be one of "L", "M", "Q", "H"');
  }
  if (!isIntegerInRange(frame.c, 0, 4294967295)) {
    errors.push('checksum "c" must be an unsigned 32-bit integer');
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }
  return { valid: true, frame: frame as unknown as HeaderFrame };
}
