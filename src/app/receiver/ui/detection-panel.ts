// Transfer detection presentation (see arc42 05_building_block_view.adoc —
// Receiver Experience). Renders the detected header's metadata into a
// `<dl>`, mirroring the sender's payload-review pattern. Shows nothing (a
// waiting status line only) until a transfer is detected — there is no
// accept step. Logic lives in `../detection.ts`; this module is
// presentation only. @see US-031

import type { TransferDetection } from "../detection";

/**
 * Renders the transfer detection state into `container`, replacing any
 * prior content, and re-renders whenever the detector's state changes.
 * @see US-031
 */
export function renderTransferDetection(
  container: HTMLElement,
  detection: TransferDetection,
): void {
  container.replaceChildren();
  container.setAttribute("role", "region");
  container.setAttribute("aria-label", "Transfer detection");

  const status = document.createElement("p");
  status.className = "transfer-detection__status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");

  const fields = document.createElement("dl");
  fields.className = "transfer-detection__fields";
  fields.hidden = true;

  container.append(status, fields);

  const render = (): void => {
    const state = detection.getState();
    if (state.status === "waiting") {
      status.textContent =
        "Not detected yet. Aim the camera at the sender's screen.";
      fields.hidden = true;
      fields.replaceChildren();
      return;
    }

    const { header } = state;
    status.textContent = "Transfer detected.";
    fields.hidden = false;
    fields.replaceChildren();

    addField(fields, "Transfer ID", String(header.id));
    addField(fields, "Payload type", header.pt === "text" ? "Text" : "File");
    addField(fields, "Size", `${header.sz} bytes`);
    if (header.pt === "file" && header.n) {
      addField(fields, "File name", header.n);
    }
    addField(fields, "Total symbols", String(header.sym));
    addField(fields, "Expected SHA-256", header.h);
  };

  render();
  detection.subscribe(render);
}

function addField(list: HTMLDListElement, term: string, value: string): void {
  const dt = document.createElement("dt");
  dt.textContent = term;
  const dd = document.createElement("dd");
  dd.textContent = value;
  list.append(dt, dd);
}
