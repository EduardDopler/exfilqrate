// Payload verification presentation (see arc42 05_building_block_view.adoc —
// Receiver Experience). Reports the verification result from `../verification.ts`:
// hidden while `"pending"`, "Verifying…" during the async hash check, then
// either `VERIFIED` or `ERR_HASH_MISMATCH` per `system-use-cases.adoc`'s
// Result Model. Logic lives in `../verification.ts`; this module is
// presentation only. @see US-042

import type { TransferVerification } from "../verification";

/**
 * Renders the verification result into `container`, replacing any prior
 * content, and re-renders whenever `verification`'s state changes.
 * @see US-042
 */
export function renderVerification(
  container: HTMLElement,
  verification: TransferVerification,
): void {
  container.replaceChildren();
  container.setAttribute("role", "region");
  container.setAttribute("aria-label", "Payload verification");

  const status = document.createElement("p");
  status.className = "verification__status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  container.append(status);

  const render = (): void => {
    const state = verification.getState();
    container.hidden = state.status === "pending";

    if (state.status === "verifying") {
      delete status.dataset["result"];
      status.textContent = "Verifying…";
    } else if (state.status === "verified") {
      status.dataset["result"] = "VERIFIED";
      status.textContent = "Verified";
    } else if (state.status === "failed") {
      status.dataset["result"] = "ERR_HASH_MISMATCH";
      status.textContent =
        "ERR_HASH_MISMATCH: the reconstructed payload does not match the sender's hash.";
    }
  };

  render();
  verification.subscribe(render);
}
