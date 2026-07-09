// Calibration training frame (see arc42 05_building_block_view.adoc).
// Mode-agnostic wire format for calibration's self-describing sweep, shared
// by the sender (encodes) and receiver (decodes). @see US-045
//
// Deliberately NOT the binary protocol/Base64-transport path (US-031):
// calibration frames are diagnostic, carry no fountain-coded payload data,
// and are plain ASCII, so there is nothing to compress or reconstruct.

import { crc32 } from "../protocol/crc32";

/** QR error-correction level. Calibration is QR-only in v1. */
export type EccLevel = "L" | "M" | "Q" | "H";

/** Fixed marker every training frame starts with — this literal string is
 * the "known content the receiver can verify" (US-045's Gherkin scenario 1),
 * on top of the CRC-32 check below. */
const MARKER = "EXQR-CAL1";

const ECC_LEVELS: readonly EccLevel[] = ["L", "M", "Q", "H"];

/** One frame of the calibration training sequence: fully self-describing,
 * readable in isolation with no back-channel. */
export interface TrainingFrame {
  /** Index of this frame's configuration within the sweep. */
  readonly configIndex: number;
  /** Index of this frame within its configuration's block. */
  readonly frameIndex: number;
  /** Total frames sent for this configuration. */
  readonly totalFrames: number;
  readonly frameRate: number;
  readonly eccLevel: EccLevel;
  readonly densityLevel: number;
}

/** Encodes a training frame as the plain ASCII string rendered into the QR
 * code. The trailing field is a CRC-32 (hex) over the fields before it,
 * reusing `core/protocol`'s checksum algorithm (DRY) so a misread digit is
 * caught even when the marker still matches. */
export function encodeTrainingFrame(frame: TrainingFrame): string {
  const fields = [
    MARKER,
    frame.configIndex,
    frame.frameIndex,
    frame.totalFrames,
    frame.frameRate,
    frame.eccLevel,
    frame.densityLevel,
  ].join(":");
  const checksum = crc32(new TextEncoder().encode(fields))
    .toString(16)
    .padStart(8, "0");
  return `${fields}:${checksum}`;
}

/** Decodes text scanned from a barcode back into a `TrainingFrame`. Returns
 * `undefined` — never throws — for anything that fails to parse, fails its
 * CRC-32, or carries an out-of-range field, mirroring `decodeQrFrame`'s and
 * `deserializeHeaderFrame`'s established defensive-parse convention. */
export function decodeTrainingFrame(text: string): TrainingFrame | undefined {
  const parts = text.split(":");
  if (parts.length !== 8 || parts[0] !== MARKER) {
    return undefined;
  }

  const [
    ,
    configIndexRaw,
    frameIndexRaw,
    totalFramesRaw,
    frameRateRaw,
    eccRaw,
    densityRaw,
    checksumRaw,
  ] = parts as [string, string, string, string, string, string, string, string];

  const fields = parts.slice(0, 7).join(":");
  const expectedChecksum = crc32(new TextEncoder().encode(fields))
    .toString(16)
    .padStart(8, "0");
  if (checksumRaw !== expectedChecksum) {
    return undefined;
  }

  const configIndex = Number(configIndexRaw);
  const frameIndex = Number(frameIndexRaw);
  const totalFrames = Number(totalFramesRaw);
  const frameRate = Number(frameRateRaw);
  const densityLevel = Number(densityRaw);

  if (
    !Number.isInteger(configIndex) ||
    configIndex < 0 ||
    !Number.isInteger(frameIndex) ||
    frameIndex < 0 ||
    !Number.isInteger(totalFrames) ||
    totalFrames < 1 ||
    !Number.isFinite(frameRate) ||
    frameRate <= 0 ||
    !Number.isInteger(densityLevel) ||
    densityLevel < 1 ||
    densityLevel > 40 ||
    !ECC_LEVELS.includes(eccRaw as EccLevel)
  ) {
    return undefined;
  }

  return {
    configIndex,
    frameIndex,
    totalFrames,
    frameRate,
    eccLevel: eccRaw as EccLevel,
    densityLevel,
  };
}
