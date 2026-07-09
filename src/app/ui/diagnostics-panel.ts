// About/Diagnostics area (see arc42 05_building_block_view.adoc — UI
// Rendering Core; system-use-cases.adoc SI-6). Mode-agnostic and always
// visible — either actor can open it to diagnose a version mismatch or a
// stale offline cache (UC-11). Shows the semantic app version and the
// integer protocol version as two separate fields (never concatenated),
// per `SYS-SI6-001`. Logic lives in `../core/app-info`; this module is
// presentation only. @see US-050

import { getAppVersion, getProtocolVersion } from "../core/app-info";

/**
 * Renders the About/Diagnostics disclosure into `container`, replacing any
 * prior content. A native `<details>/<summary>` needs no extra ARIA for its
 * own open/close state (same pattern as the verification hash disclosure,
 * US-043). @see US-050
 */
export function renderDiagnostics(container: HTMLElement): void {
  container.replaceChildren();

  const details = document.createElement("details");
  details.className = "diagnostics-panel";

  const summary = document.createElement("summary");
  summary.textContent = "About / Diagnostics";
  details.append(summary);

  const versions = document.createElement("dl");
  versions.className = "diagnostics-panel__versions";
  addField(versions, "App version", getAppVersion());
  addField(versions, "Protocol version", String(getProtocolVersion()));
  details.append(versions);

  container.append(details);
}

function addField(list: HTMLDListElement, term: string, value: string): void {
  const dt = document.createElement("dt");
  dt.textContent = term;
  const dd = document.createElement("dd");
  dd.textContent = value;
  list.append(dt, dd);
}
