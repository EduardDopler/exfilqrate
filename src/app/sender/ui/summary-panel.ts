// Live payload summary presentation (see arc42 05_building_block_view.adoc —
// Sender Experience). Renders the summary built by `../summary.ts` as soon
// as text is entered or a file is selected, updating live and settling to
// the SHA-256 once the debounce fires. Logic lives in `../summary.ts`; this
// module is presentation only. @see US-060
//
// Also the sole box shown once "Start Transfer" is pressed: a fresh
// transfer ID appears alongside the same figures (as a de-emphasized
// caption, not a regular field, since it matters far less than the rest of
// the summary — its line is always reserved so it never shifts the rest of
// the box when it appears), an image thumbnail appears for image files,
// and a flashing warning note is always shown once a payload is present —
// folded in here rather than kept as a separate preflight review (US-021's
// superseding note). The protocol version is deliberately NOT repeated here
// — it is fixed for the whole app session and already shown in the About/
// Diagnostics area (US-050). The SHA-256 shows only a short prefix by
// default, with a "…" button to unfold the full digest.

import { formatByteSize, isImageMimeType } from "../../core/io";
import type {
  HashStatus,
  LiveSummaryController,
  LiveSummaryState,
} from "../summary";

/** How many leading hex characters of the SHA-256 to show before the "…"
 * unfold button reveals the rest. */
const HASH_PREVIEW_LENGTH = 12;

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
  // Whether the full SHA-256 is currently unfolded — local presentation
  // state only, reset whenever the underlying summary actually changes (a
  // new payload, a settled digest, a begun transfer) so a stale expansion
  // never lingers once the value behind it has changed.
  let hashExpanded = false;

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
    addField(fields, "Size", formatByteSize(summary.byteSize));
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
    addHashField(fields, effectiveHashStatus, hashExpanded, () => {
      hashExpanded = !hashExpanded;
      render(liveSummary.getState());
    });

    const flashingNote = document.createElement("p");
    flashingNote.className = "payload-summary__flashing-note";
    flashingNote.textContent =
      "Warning: rapid flashing may occur during transmission.";
    container.append(flashingNote);

    // Always present (even before a transfer begins) so its reserved line
    // height never shifts the rest of the box once a transfer starts —
    // only its content changes.
    const transferIdCaption = document.createElement("p");
    transferIdCaption.className = "payload-summary__transfer-id";
    transferIdCaption.textContent = transfer
      ? `Transfer ID: ${transfer.id}`
      : "";
    container.append(transferIdCaption);
  };

  render(liveSummary.getState());
  liveSummary.subscribe((state) => {
    hashExpanded = false;
    render(state);
  });
}

/**
 * Renders the SHA-256 term/value pair. Shows only a short prefix by
 * default — the full 64-character digest is rarely needed at a glance and
 * would otherwise dominate the box's width — with a "…" button that
 * unfolds the rest on demand. The value and button are plain inline
 * siblings (a text span, a space, then the button), deliberately not laid
 * out with `display: flex` in CSS: a flex row keeps the button as its own
 * item beside the whole value, which looks wrong once the expanded
 * 64-character hash wraps onto a second line — plain inline flow instead
 * lets the button wrap naturally right after the last character, like any
 * other word. @see US-060
 */
function addHashField(
  list: HTMLDListElement,
  hashStatus: HashStatus,
  expanded: boolean,
  onToggle: () => void,
): void {
  const dt = document.createElement("dt");
  dt.textContent = "SHA-256";
  dt.title =
    "A cryptographic fingerprint the receiver checks the reconstructed payload against, to confirm nothing changed in transit.";

  const dd = document.createElement("dd");
  dd.className = "payload-summary__hash";

  if (hashStatus.state !== "ready") {
    dd.textContent = "Computing…";
    list.append(dt, dd);
    return;
  }

  const { hash } = hashStatus;
  const value = document.createElement("span");
  value.className = "payload-summary__hash-value";
  value.textContent = expanded ? hash : hash.slice(0, HASH_PREVIEW_LENGTH);
  dd.append(value, " ");

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "payload-summary__hash-toggle";
  toggle.textContent = "…";
  toggle.setAttribute("aria-expanded", String(expanded));
  toggle.setAttribute(
    "aria-label",
    expanded ? "Hide full SHA-256" : "Show full SHA-256",
  );
  toggle.addEventListener("click", onToggle);
  dd.append(toggle);

  list.append(dt, dd);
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
