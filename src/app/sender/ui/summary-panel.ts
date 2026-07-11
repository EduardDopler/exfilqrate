// Live payload summary presentation (see arc42 05_building_block_view.adoc —
// Sender Experience). Renders the summary built by `../summary.ts` as soon
// as text is entered or a file is selected, updating live and settling to
// the SHA-256 once the debounce fires. Logic lives in `../summary.ts`; this
// module is presentation only. @see US-060

import type { LiveSummaryController, LiveSummaryState } from "../summary";

/**
 * Renders the live payload summary into `container`, replacing any prior
 * content and hiding entirely while empty (US-060's "no stale summary"
 * scenario). Deliberately NOT a `role="status"` live region: the sender
 * screen already has one (its start/stop status message), and a second
 * unscoped live region would make `getByRole("status")` ambiguous for any
 * caller — a `role="region"` labelled landmark (the same pattern
 * `review-panel.ts` uses) needs no such live announcement here anyway,
 * since the summary is visibly inline as the user types. @see US-060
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

    const fields = document.createElement("dl");
    container.append(fields);

    const { summary, hashStatus } = state;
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
    addField(
      fields,
      "SHA-256",
      hashStatus.state === "ready" ? hashStatus.hash : "Computing…",
      "A cryptographic fingerprint the receiver checks the reconstructed payload against.",
    );
  };

  render(liveSummary.getState());
  liveSummary.subscribe(render);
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
