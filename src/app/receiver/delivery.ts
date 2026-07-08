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

/** Generic fallback file name offered when a verified file payload's
 * original name is unavailable (UC-05 extension 11a: "Save or Download
 * proceeds with a browser or OS default name"). @see US-040 */
const DEFAULT_FILE_DOWNLOAD_NAME = "download";

/** Characters that are illegal in file names on at least one major OS
 * (`/ \ : * ? " < > |`), per SI-3's "Filesystem Sanitization" note. */
const ILLEGAL_FILE_NAME_CHARS = /[/\\:*?"<>|]/g;

/**
 * Returns a save/download-suggested file name for a verified file payload's
 * original name, replacing filesystem-illegal characters with a dash
 * (SI-3: "the PWA sanitizes illegal characters to dashes and lets the host
 * OS finalize the name", UC-05 BR-006). Falls back to a fixed generic name
 * when no original name is available. Further OS-level sanitization beyond
 * this app-level pass is expected and out of scope (the Gherkin's "OS may
 * sanitize the name" scenario). @see US-040
 */
export function suggestedFileName(originalName: string | undefined): string {
  if (!originalName) {
    return DEFAULT_FILE_DOWNLOAD_NAME;
  }
  return originalName.replace(ILLEGAL_FILE_NAME_CHARS, "-");
}

/**
 * Whether the browser supports copying an image to the clipboard
 * (`ClipboardItem` plus `navigator.clipboard.write`), so a verified image's
 * Copy button is offered only "where the browser supports it" (US-039's
 * Gherkin). References the globals directly, following the same pattern as
 * `core/pwa`/`core/media` (stubbable in tests via `vi.stubGlobal`). @see
 * US-039
 */
export function supportsImageCopy(): boolean {
  return (
    typeof ClipboardItem !== "undefined" &&
    typeof navigator !== "undefined" &&
    typeof navigator.clipboard?.write === "function"
  );
}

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
