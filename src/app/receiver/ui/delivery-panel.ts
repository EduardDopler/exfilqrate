// Verified payload delivery (see arc42 05_building_block_view.adoc —
// Receiver Experience; SI-3: File System and Clipboard Integration API).
// Shown only once a transfer is fully reconstructed *and* verified
// (US-042) — delivery actions never appear before that point, and nothing
// is ever auto-saved (UC-04 BR-004, UC-05 BR-004). Logic for producing
// displayable/deliverable content lives in `../delivery.ts`; this module is
// presentation only. @see US-038

import { isImageMimeType } from "../../core/io";
import type { TransferCollection } from "../collection";
import {
  decodeVerifiedText,
  suggestedFileName,
  supportsImageCopy,
  TEXT_DOWNLOAD_FILE_NAME,
} from "../delivery";
import type { TransferVerification } from "../verification";

/** MIME type used for a file download when the header did not report one
 * (US-040). */
const DEFAULT_FILE_MIME_TYPE = "application/octet-stream";

/** How long the copy button shows its "Copied" confirmation before
 * reverting to its resting label. @see US-038 */
const COPY_FEEDBACK_MS = 2000;

/**
 * Renders the delivery panel into `container`, replacing any prior content,
 * and re-renders whenever `collection` or `verification` change. Stays
 * hidden until `verification` reports `"verified"` (SI-3
 * `SYS-SI3-001`/`SYS-SI3-002`: delivery is enabled only after an exact hash
 * match, never on a mismatch or partial reconstruction). @see US-038
 */
export function renderDelivery(
  container: HTMLElement,
  collection: TransferCollection,
  verification: TransferVerification,
): void {
  container.replaceChildren();
  container.classList.add("delivery");
  container.setAttribute("role", "region");
  container.setAttribute("aria-label", "Delivery");

  const textBox = document.createElement("textarea");
  textBox.className = "delivery__text";
  textBox.readOnly = true;
  textBox.hidden = true;

  const imagePreview = document.createElement("img");
  imagePreview.className = "delivery__image-preview";
  imagePreview.alt = "Verified image preview";
  imagePreview.hidden = true;

  const copyButton = document.createElement("button");
  copyButton.type = "button";
  copyButton.textContent = "Copy";
  copyButton.hidden = true;
  let copyFeedbackTimer: ReturnType<typeof setTimeout> | undefined;
  const flashCopied = (): void => {
    copyButton.textContent = "Copied";
    clearTimeout(copyFeedbackTimer);
    copyFeedbackTimer = setTimeout(() => {
      copyButton.textContent = "Copy";
    }, COPY_FEEDBACK_MS);
  };

  const saveButton = document.createElement("button");
  saveButton.type = "button";
  saveButton.textContent = "Save / Download";
  saveButton.hidden = true;

  container.append(textBox, imagePreview, copyButton, saveButton);

  const render = (): void => {
    const verificationState = verification.getState();
    const collectionState = collection.getState();
    const verified =
      verificationState.status === "verified" &&
      collectionState.status === "complete";
    container.hidden = !verified;
    if (!verified || collectionState.status !== "complete") {
      return;
    }

    const header = collectionState.header;
    if (header.pt === "text") {
      const text = decodeVerifiedText(collectionState.payload);
      textBox.value = text;
      textBox.hidden = false;
      imagePreview.hidden = true;
      copyButton.hidden = false;
      copyButton.onclick = () => {
        void navigator.clipboard?.writeText(text).then(flashCopied);
      };
      saveButton.hidden = false;
      saveButton.onclick = () =>
        downloadBlob(
          new Blob([text], { type: "text/plain" }),
          TEXT_DOWNLOAD_FILE_NAME,
        );
      return;
    }

    textBox.hidden = true;
    saveButton.hidden = false;
    const fileName = suggestedFileName(header.n);
    const mimeType = header.m ?? DEFAULT_FILE_MIME_TYPE;
    const payload = collectionState.payload;
    const blob = new Blob([payload.slice()], { type: mimeType });
    saveButton.onclick = () => downloadBlob(blob, fileName);

    // Verified image preview and Copy, offered only for image payloads and
    // only once verified — never while a transfer is still in progress
    // (US-039's "no preview before verification"; enforced structurally
    // since this whole branch only runs when `verified` is true).
    if (isImageMimeType(header.m ?? null)) {
      const url = URL.createObjectURL(blob);
      imagePreview.addEventListener("load", () => URL.revokeObjectURL(url), {
        once: true,
      });
      imagePreview.src = url;
      imagePreview.hidden = false;

      if (supportsImageCopy()) {
        copyButton.hidden = false;
        copyButton.onclick = () => {
          void navigator.clipboard
            ?.write([new ClipboardItem({ [mimeType]: blob })])
            .then(flashCopied);
        };
      } else {
        copyButton.hidden = true;
      }
    } else {
      imagePreview.hidden = true;
      copyButton.hidden = true;
    }
  };

  render();
  collection.subscribe(render);
  verification.subscribe(render);
}

/**
 * Triggers a browser download of `blob` suggested as `fileName`, per SI-3's
 * processing steps: an in-memory `Blob`, a revocable Object URL, a hidden
 * `a[download]` anchor clicked programmatically in response to the user's
 * explicit action, then the Object URL is revoked in a deferred block so
 * the click has already been dispatched. @see US-038
 */
function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
