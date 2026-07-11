// Sender payload review presentation (see arc42 05_building_block_view.adoc —
// Sender Experience). Renders the preflight review built by `../review.ts`:
// payload-type-specific details, an image thumbnail when applicable
// (US-028), SHA-256 status, transfer ID, protocol version, and the flashing
// safety note. Logic lives in `../review.ts`; this module is presentation
// only. @see US-021

import { isImageMimeType } from "../../core/io";
import type { PayloadReviewController } from "../review";

/**
 * Renders the payload review into `container`, replacing any prior content,
 * and subscribes to hash-status updates so "Computing…" resolves to the
 * digest once ready. @see US-021
 */
export function renderPayloadReview(
  container: HTMLElement,
  review: PayloadReviewController,
): void {
  container.replaceChildren();
  container.setAttribute("role", "region");
  container.setAttribute("aria-label", "Payload review");

  const { payload } = review.getState();
  if (payload.type === "file" && isImageMimeType(payload.mimeType)) {
    container.append(renderThumbnail(payload.bytes, payload.mimeType));
  }

  const fields = document.createElement("dl");
  fields.className = "payload-review__fields";
  container.append(fields);

  const render = (): void => {
    fields.replaceChildren();
    const state = review.getState();
    const { payload } = state;

    addField(fields, "Payload type", payload.type === "text" ? "Text" : "File");
    if (payload.type === "text") {
      addField(fields, "Characters", String(payload.characterCount));
      addField(fields, "Size", `${payload.byteSize} bytes`);
    } else {
      addField(fields, "File name", payload.fileName ?? "unknown");
      addField(fields, "Size", `${payload.byteSize} bytes`);
      addField(fields, "Type", payload.mimeType ?? "unknown");
    }
    addField(
      fields,
      "SHA-256",
      state.hashStatus.state === "ready" ? state.hashStatus.hash : "Computing…",
      "A cryptographic fingerprint the receiver checks the reconstructed payload against, to confirm nothing changed in transit.",
    );
    addField(
      fields,
      "Transfer ID",
      String(state.transferId),
      "Distinguishes this transfer from any other running at the same time.",
    );
    addField(
      fields,
      "Protocol version",
      String(state.protocolVersion),
      "Must match on both devices for a transfer to be readable.",
    );
  };

  render();
  review.subscribe(render);

  const flashingNote = document.createElement("p");
  flashingNote.className = "payload-review__flashing-note";
  flashingNote.textContent =
    "Warning: rapid flashing may occur during transmission.";
  container.append(flashingNote);
}

/**
 * Builds an `<img>` thumbnail from the selected image file's exact bytes, via
 * a short-lived object URL that is revoked as soon as the image has loaded
 * (the bytes are already decoded into the image by then, so the URL is no
 * longer needed). @see US-028
 */
function renderThumbnail(
  bytes: Uint8Array,
  mimeType: string | null,
): HTMLImageElement {
  const thumbnail = document.createElement("img");
  thumbnail.className = "payload-review__thumbnail";
  thumbnail.alt = "Preview of the selected image";

  const url = URL.createObjectURL(
    new Blob([bytes.slice()], { type: mimeType ?? undefined }),
  );
  thumbnail.addEventListener("load", () => URL.revokeObjectURL(url), {
    once: true,
  });
  thumbnail.src = url;

  return thumbnail;
}

/**
 * Appends a term/value pair. An optional `description` is offered only as a
 * `title` tooltip on the term — detail on request, not always-on technical
 * text (US-069) — without ever removing the value itself from view, which
 * stays exactly as visible as before this ticket. @see US-069
 */
function addField(
  list: HTMLDListElement,
  term: string,
  value: string,
  description?: string,
): void {
  const dt = document.createElement("dt");
  dt.textContent = term;
  if (description) {
    dt.title = description;
  }
  const dd = document.createElement("dd");
  dd.textContent = value;
  list.append(dt, dd);
}
