// Ingestion & Security (see arc42 05_building_block_view.adoc).
// Implemented starting with US-019 (Text payload input) and
// US-020 (File payload input).

/**
 * Whether `mimeType` identifies an image. Used for the sender's preflight
 * thumbnail (US-028) and the receiver's verified image preview/copy
 * (US-039). A missing/unknown MIME type is treated as "not an image"
 * rather than guessed from the file name or bytes.
 */
export function isImageMimeType(mimeType: string | null): boolean {
  return mimeType !== null && mimeType.startsWith("image/");
}

/** Binary (1024-based) magnitude labels for `formatByteSize`, using the
 * common "KB"/"MB" names rather than the strictly-correct "KiB"/"MiB" —
 * matches this app's existing byte-rate display convention (the
 * receiver/sender throughput panels' "KB/s"). */
const BYTE_SIZE_UNITS = ["KB", "MB", "GB", "TB"] as const;

/**
 * Formats a byte count for display as a human-readable size alongside the
 * exact count, e.g. `"4.2 KB (4,300 bytes)"` — the human-readable figure
 * is rounded to one decimal place and both figures use
 * `Intl.NumberFormat` for locale-aware grouping/decimal separators
 * (`locale` defaults to the runtime's own locale, same as omitting a
 * locale argument to `Intl.NumberFormat` itself). Below 1024 bytes, the
 * exact count is shown on its own with no redundant parenthetical.
 */
export function formatByteSize(bytes: number, locale?: string): string {
  const exact = `${new Intl.NumberFormat(locale).format(bytes)} bytes`;
  if (bytes < 1024) {
    return exact;
  }

  let value = bytes;
  let unitIndex = -1;
  do {
    value /= 1024;
    unitIndex += 1;
  } while (value >= 1024 && unitIndex < BYTE_SIZE_UNITS.length - 1);

  const rounded = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
  return `${rounded} ${BYTE_SIZE_UNITS[unitIndex] as string} (${exact})`;
}

/**
 * Computes the SHA-256 of the full payload bytes, using the browser-native
 * `SubtleCrypto` (`crypto.subtle`), per SI-1's processing step 3 ("compute
 * the SHA-256 over the full payload bytes and place it in the header").
 *
 * @returns the digest as a 64-character lowercase hex string, matching the
 * header frame's `h` field format (`US-011`). @see US-041
 */
export async function hashPayload(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    // BufferSource wants a "real" ArrayBuffer-backed view; slice guards
    // against a caller-supplied Uint8Array over a SharedArrayBuffer or a
    // partial view, which crypto.subtle.digest does not accept in all
    // environments.
    bytes.slice(),
  );
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
