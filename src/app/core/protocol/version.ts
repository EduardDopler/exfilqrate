// Single integer protocol version (see SI-1 SYS-SI1-004, VR-03, ADR 4
// "Fail Fast on Version Incompatibility"). @see US-015
//
// Exact match is required: sender and receiver interoperate only when their
// integer protocol versions are identical. Any breaking protocol change must
// increment this constant.

/** The current integer protocol compatibility version. */
export const PROTOCOL_VERSION = 1;

/** Returns whether `frameVersion` matches `localVersion` exactly (VR-03).
 * Used both to compare an incoming header against the receiver's own
 * compiled version, and to compare a data frame's version against the active
 * header's version it already accepted (VR-04). */
export function isProtocolVersionCompatible(
  frameVersion: number,
  localVersion: number = PROTOCOL_VERSION,
): boolean {
  return frameVersion === localVersion;
}
