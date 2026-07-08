// Delivery of verified payloads (see arc42 05_building_block_view.adoc —
// Receiver Experience; SI-3: File System and Clipboard Integration API).
// Once a transfer is Verified (US-042), the receiver may act deliberately on
// the reconstructed payload — nothing is ever auto-saved (UC-04 BR-004,
// UC-05 BR-004). This module holds the pure, DOM-free logic for turning a
// completed transfer's header/payload into deliverable content;
// `ui/delivery-panel.ts` wires it to Copy/Save controls. @see US-038

/** Suggested file name when saving/downloading verified text as a file.
 * Text payloads carry no original file name (unlike US-040's file
 * payloads), so a fixed, descriptive name is used instead. @see US-038 */
export const TEXT_DOWNLOAD_FILE_NAME = "received-text.txt";

/**
 * Decodes a verified text payload's reconstructed bytes as UTF-8, for
 * read-only display, Copy, and Save/Download. Uses the platform
 * `TextDecoder` with no normalization or line-ending conversion, so the
 * decoded text is the exact reverse of `createTextPayload`'s encode
 * (US-019) — CRLF and LF survive exactly, matching SI-3's "exact
 * reconstructed bytes" output guarantee. @see US-038
 */
export function decodeVerifiedText(payload: Uint8Array): string {
  return new TextDecoder().decode(payload);
}
