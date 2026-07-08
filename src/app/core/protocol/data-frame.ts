// Data (symbol) frame schema (see SI-1 in system-use-cases.adoc). @see US-012
//
// `d` models the encoded symbol as raw bytes (`Uint8Array`) rather than the
// spec's illustrative Base64 string: SI-1 shows Base64-in-JSON only for
// readability and asks the real wire format to favor compact binary framing,
// so the in-memory representation already carries bytes directly.
//
// `ix` is the *explicit set* of source-symbol indices this block combines,
// not a single "seed/index" scalar: the adopted fountain codec
// (`luby-transform`, ADR 5) uses non-seeded randomness for its repair phase,
// which a receiver cannot reproduce from a seed alone, so the sender must
// transmit the actual index set (SI-1's note). Wired from the fountain
// codec's `EncodedSymbol.indices` by US-024.

/** A data (symbol) frame: carries one erasure-coded payload block plus the
 * identifiers the fountain decoder needs to place or combine it. */
export interface DataFrame {
  /** Frame type discriminator. */
  readonly t: "D";
  /** Protocol version. */
  readonly v: number;
  /** Transfer identifier; must match the active header frame's `id`. */
  readonly id: number;
  /** Output frame sequence number. */
  readonly seq: number;
  /** Set of source-symbol indices this encoded symbol combines (degree ≥ 1).
   * A single-element array is a direct source symbol; more elements mark a
   * repair symbol. */
  readonly ix: readonly number[];
  /** Encoded symbol payload bytes. */
  readonly d: Uint8Array;
  /** Unsigned 32-bit CRC-32 checksum, computed with this field zeroed. */
  readonly c: number;
}

/** Fields the sender supplies to build a data frame. `t` and `c` are set by
 * `buildDataFrame` and `sealFrame` (US-013) respectively. */
export type DataFrameFields = Omit<DataFrame, "t" | "c">;

/** Builds a data frame from trusted, already-validated sender-side fields.
 * The checksum starts at `0`; sealing it with the real CRC-32 is US-013's
 * concern. @see US-012 */
export function buildDataFrame(fields: DataFrameFields): DataFrame {
  return { t: "D", ...fields, c: 0 };
}

export type DataFrameValidationResult =
  | { readonly valid: true; readonly frame: DataFrame }
  | { readonly valid: false; readonly errors: readonly string[] };

function isInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value);
}

function isIntegerInRange(value: unknown, min: number, max: number): boolean {
  return isInteger(value) && value >= min && value <= max;
}

function isValidIndexSet(value: unknown): value is readonly number[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((entry) => isIntegerInRange(entry, 0, 4294967295))
  );
}

/** Validates a decoded, untrusted candidate against the data frame schema.
 * Structural only, plus the optional transfer-ID binding check: when
 * `expectedTransferId` is given (the active header's `id`), a mismatch is
 * rejected so symbols never merge across transfers (VR-08). @see US-012 */
export function validateDataFrame(
  candidate: unknown,
  expectedTransferId?: number,
): DataFrameValidationResult {
  const errors: string[] = [];

  if (typeof candidate !== "object" || candidate === null) {
    return { valid: false, errors: ["data frame must be an object"] };
  }

  const frame = candidate as Record<string, unknown>;

  if (frame.t !== "D") {
    errors.push('frame type "t" must be "D"');
  }
  if (!isInteger(frame.v) || (frame.v as number) < 0) {
    errors.push('protocol version "v" must be a non-negative integer');
  }
  if (!isIntegerInRange(frame.id, 1, 4294967295)) {
    errors.push('transfer id "id" must be an integer in [1, 4294967295]');
  } else if (
    expectedTransferId !== undefined &&
    frame.id !== expectedTransferId
  ) {
    errors.push(
      `transfer id "id" (${String(frame.id)}) does not match the active header's id (${expectedTransferId})`,
    );
  }
  if (!isIntegerInRange(frame.seq, 0, 2147483647)) {
    errors.push('sequence number "seq" must be an integer in [0, 2147483647]');
  }
  if (!isValidIndexSet(frame.ix)) {
    errors.push(
      'source-symbol indices "ix" must be a non-empty array of unsigned 32-bit integers',
    );
  }
  if (!(frame.d instanceof Uint8Array) || frame.d.length === 0) {
    errors.push('symbol data "d" must be a non-empty byte array');
  }
  if (!isIntegerInRange(frame.c, 0, 4294967295)) {
    errors.push('checksum "c" must be an unsigned 32-bit integer');
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }
  return { valid: true, frame: frame as unknown as DataFrame };
}
