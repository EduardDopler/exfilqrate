// Partial text preview presentation (see arc42 05_building_block_view.adoc
// — Receiver Experience; PRD _Progress Visualization_ (text)). Shows the
// provisional preview text materializing as symbols arrive, for text
// payloads only (US-036's binary progress grid covers file payloads
// instead). No Copy action exists here at all — that arrives with US-038
// (Deliver text), gated on verification (US-041/US-042) — so "Copy stays
// disabled until verified" is satisfied by this ticket simply not offering
// one yet. Logic lives in `../collection.ts`; this module is presentation
// only. @see US-035

import type { TransferCollection } from "../collection";

/**
 * Renders the partial text preview into `container`, replacing any prior
 * content. Hidden whenever the detected transfer is not a text payload, or
 * no transfer has been detected yet. @see US-035
 */
export function renderPartialTextPreview(
  container: HTMLElement,
  collection: TransferCollection,
): void {
  container.replaceChildren();
  container.classList.add("partial-text-preview");
  container.setAttribute("role", "region");
  container.setAttribute("aria-label", "Partial text preview");

  const preview = document.createElement("pre");
  preview.className = "partial-text-preview__text";

  container.append(preview);

  const render = (): void => {
    const state = collection.getState();
    const isText = state.status !== "waiting" && state.header.pt === "text";

    container.hidden = !isText;
    if (!isText) {
      preview.textContent = "";
      return;
    }

    preview.textContent = collection.getPartialText() ?? "";
  };

  render();
  collection.subscribe(render);
}
