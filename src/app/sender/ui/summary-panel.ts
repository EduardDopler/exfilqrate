// Live payload summary presentation (see arc42 05_building_block_view.adoc —
// Sender Experience). Renders the summary built by `../summary.ts` as soon
// as text is entered or a file is selected, updating live and settling to
// the SHA-256 once the debounce fires. Logic lives in `../summary.ts`; this
// module is presentation only. @see US-060
//
// Also the sole box shown once "Start transfer" is pressed: a fresh
// transfer ID and the protocol compatibility version appear alongside the
// same figures, an image thumbnail appears for image files, and a flashing
// warning note is always shown once a payload is present — folded in here
// rather than kept as a separate preflight review (US-021's superseding
// note). The transfer ID is shown as a de-emphasized caption, not a regular
// field, since it matters far less than the rest of the summary.

import { isImageMimeType } from "../../core/io";
import { PROTOCOL_VERSION } from "../../core/protocol";
import type { LiveSummaryController, LiveSummaryState } from "../summary";

/**
 * Renders the live payload summary into `container`, replacing any prior
 * content and hiding entirely while empty (US-060's "no stale summary"
 * scenario). Deliberately NOT a `role="status"` live region: the sender
 * screen already has one (its start/stop status message), and a second
 * unscoped live region would make `getByRole("status")` ambiguous for any
 * caller — a `role="region"` labelled landmark needs no such live
 * announcement here anyway, since the summary is visibly inline as the
 * user types. @see US-060
 */
export function renderLiveSummary(
  container: HTMLElement,
  liveSummary: LiveSummaryController,
): void {
  const render = (state: LiveSummaryState): void => {
    container.replaceChildren();

    if (state.status === "empty") {
      container.hidden = true;
      container.removeAttribute("role");
      container.removeAttribute("aria-label");
      return;
    }

    container.hidden = false;
    container.setAttribute("role", "region");
    container.setAttribute("aria-label", "Payload summary");

    const { payload, summary, hashStatus, transfer } = state;

    if (payload.type === "file" && isImageMimeType(payload.mimeType)) {
      container.append(renderThumbnail(payload.bytes, payload.mimeType));
    }

    const fields = document.createElement("dl");
    container.append(fields);

    if (summary.kind === "text") {
      addField(fields, "Characters", String(summary.characterCount));
    } else {
      addField(fields, "File name", summary.fileName ?? "unknown");
    }
    addField(fields, "Size", `${summary.byteSize} bytes`);
    if (summary.kind === "file") {
      addField(fields, "Type", summary.mimeType ?? "unknown");
    }
    addField(
      fields,
      "Estimated source symbols",
      String(summary.estimatedSourceSymbols),
      "How many QR frames carry unique data before any repeat/repair frames, at the current settings.",
    );
    addField(
      fields,
      "Estimated duration",
      `~${Math.ceil(summary.estimatedDurationSeconds)} s`,
      "A theoretical estimate based on the current settings, not a measured receiver speed.",
    );
    // Once a transfer has begun, its own independently-computed hash is
    // authoritative (it is what actually gets embedded in the header); the
    // live preview's hash above is only ever shown before that.
    const effectiveHashStatus = transfer?.hashStatus ?? hashStatus;
    addField(
      fields,
      "SHA-256",
      effectiveHashStatus.state === "ready"
        ? effectiveHashStatus.hash
        : "Computing…",
      "A cryptographic fingerprint the receiver checks the reconstructed payload against, to confirm nothing changed in transit.",
    );
    addField(
      fields,
      "Protocol version",
      String(PROTOCOL_VERSION),
      "Must match on both devices for a transfer to be readable.",
    );

    const flashingNote = document.createElement("p");
    flashingNote.className = "payload-summary__flashing-note";
    flashingNote.textContent =
      "Warning: rapid flashing may occur during transmission.";
    container.append(flashingNote);

    if (transfer) {
      const transferIdCaption = document.createElement("p");
      transferIdCaption.className = "payload-summary__transfer-id";
      transferIdCaption.textContent = `Transfer ID: ${transfer.id}`;
      container.append(transferIdCaption);
    }
  };

  render(liveSummary.getState());
  liveSummary.subscribe(render);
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
  thumbnail.className = "payload-summary__thumbnail";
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
 * text (US-069) — without removing the value itself from view. @see US-069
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
