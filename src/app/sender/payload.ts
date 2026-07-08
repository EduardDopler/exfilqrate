// Sender payload input (see arc42 05_building_block_view.adoc — Sender
// Experience; supplementary-entity-model.adoc — Payload/TextPayload/FilePayload).
// Turns raw user input (typed text or a selected file) into an exact-bytes
// payload, rejecting an empty selection. @see US-019, US-020

/**
 * Result code raised when a sender tries to build a payload with no text
 * entered or no file selected. Mirrors the shared result model in
 * `system-use-cases.adoc`. @see US-019, US-020
 */
export const ERR_EMPTY_PAYLOAD = "ERR_EMPTY_PAYLOAD";

/** Error thrown when payload input is empty. Carries {@link ERR_EMPTY_PAYLOAD}. */
export class EmptyPayloadError extends Error {
  readonly code = ERR_EMPTY_PAYLOAD;

  constructor(message = "No text entered or no file selected.") {
    super(message);
    this.name = "EmptyPayloadError";
  }
}

/** The entered Unicode text, encoded as exact UTF-8 bytes. @see US-019 */
export interface TextPayload {
  readonly type: "text";
  readonly bytes: Uint8Array;
  readonly byteSize: number;
  /** Count of Unicode characters (code points), for review display. */
  readonly characterCount: number;
}

/** A single selected file, preserved byte for byte, with metadata. @see US-020 */
export interface FilePayload {
  readonly type: "file";
  readonly bytes: Uint8Array;
  readonly byteSize: number;
  /** Original name when available; treated as metadata. */
  readonly fileName: string | null;
  /** Original MIME type when available. */
  readonly mimeType: string | null;
}

/** The single unit of user data a transfer carries. */
export type Payload = TextPayload | FilePayload;

/**
 * Whether `mimeType` identifies an image, for the preflight thumbnail
 * (US-028). A missing/unknown MIME type is treated as "not an image" rather
 * than guessed from the file name or bytes. @see US-028
 */
export function isImageMimeType(mimeType: string | null): boolean {
  return mimeType !== null && mimeType.startsWith("image/");
}

/**
 * Builds a {@link TextPayload} from entered text. The text is encoded as UTF-8
 * with no app-level normalization and no line-ending conversion, so CRLF and LF
 * survive exactly. An empty string is rejected with {@link EmptyPayloadError}.
 * Whitespace-only text is still text and is accepted. @see US-019
 */
export function createTextPayload(text: string): TextPayload {
  if (text === "") {
    throw new EmptyPayloadError();
  }

  const bytes = new TextEncoder().encode(text);
  return {
    type: "text",
    bytes,
    byteSize: bytes.byteLength,
    characterCount: [...text].length,
  };
}

/**
 * Builds a {@link FilePayload} from a single selected file, preserving its
 * bytes exactly and capturing its name and MIME type when the browser reports
 * them. No file selected is rejected with {@link EmptyPayloadError}, the same
 * result code as an empty text payload (US-019), per the shared result model.
 * @see US-020
 */
export async function createFilePayload(
  file: File | null,
): Promise<FilePayload> {
  if (!file) {
    throw new EmptyPayloadError();
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  return {
    type: "file",
    bytes,
    byteSize: bytes.byteLength,
    fileName: file.name || null,
    mimeType: file.type || null,
  };
}
