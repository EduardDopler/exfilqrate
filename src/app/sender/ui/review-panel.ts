// Sender payload review presentation (see arc42 05_building_block_view.adoc —
// Sender Experience). Renders the preflight review built by `../review.ts`:
// payload-type-specific details, SHA-256 status, transfer ID, protocol
// version, and the flashing safety note. Logic lives in `../review.ts`; this
// module is presentation only. @see US-021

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
    );
    addField(fields, "Transfer ID", String(state.transferId));
    addField(fields, "Protocol version", String(state.protocolVersion));
  };

  render();
  review.subscribe(render);

  const flashingNote = document.createElement("p");
  flashingNote.className = "payload-review__flashing-note";
  flashingNote.textContent =
    "Warning: rapid flashing may occur during transmission.";
  container.append(flashingNote);
}

function addField(list: HTMLDListElement, term: string, value: string): void {
  const dt = document.createElement("dt");
  dt.textContent = term;
  const dd = document.createElement("dd");
  dd.textContent = value;
  list.append(dt, dd);
}
