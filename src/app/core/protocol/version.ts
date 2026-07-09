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

// Protocol mismatch result code and messaging (SI-1 `SYS-SI1-004`, SI-6
// `SYS-SI6-002`, UC-10 BR-002). @see US-051

/** Result code shown when a header's protocol version does not match the
 * receiver's own. */
export const ERR_PROTO_MISMATCH = "ERR_PROTO_MISMATCH";

/** The exact SI-6 wording, naming both observed protocol versions. */
export function formatProtocolMismatchMessage(
  senderVersion: number,
  receiverVersion: number,
): string {
  return `Both devices need a matching protocol version (sender ${senderVersion}, receiver ${receiverVersion}).`;
}

/** Recovery guidance from `SYS-SI1-004`'s EARS error text: update both
 * devices' PWA and refresh to clear a stale offline cache. */
export const PROTOCOL_MISMATCH_RECOVERY_HINT =
  "Ensure both devices run the latest exfilqrate PWA. Refresh the page to update offline caches.";
