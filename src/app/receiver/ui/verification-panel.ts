// Payload verification presentation (see arc42 05_building_block_view.adoc —
// Receiver Experience). Reports the verification result from `../verification.ts`:
// hidden while `"pending"`, "Verifying…" during the async hash check, then
// either `VERIFIED` or `ERR_HASH_MISMATCH` per `system-use-cases.adoc`'s
// Result Model. On a match, a `<details>` disclosure reveals the full
// 64-char hash with a copy button, so the main UI stays uncluttered but the
// hash can still be inspected (US-043). Logic lives in `../verification.ts`;
// this module is presentation only. @see US-042, US-043

import { logDisplayedError } from "../../ui/error-log";
import type { TransferVerification } from "../verification";

/** How long the copy button shows its "Copied" confirmation before
 * reverting to its resting label. @see US-043 */
const COPY_FEEDBACK_MS = 2000;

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
  container.classList.add("verification");
  container.setAttribute("role", "region");
  container.setAttribute("aria-label", "Payload verification");

  const status = document.createElement("p");
  status.className = "verification__status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");

  const details = document.createElement("details");
  details.className = "verification__details";
  details.hidden = true;

  const summary = document.createElement("summary");
  summary.textContent = "Verification details";
  details.append(summary);

  const hashValue = document.createElement("code");
  hashValue.className = "verification__hash";

  const copyButton = document.createElement("button");
  copyButton.type = "button";
  copyButton.textContent = "Copy hash";
  let copyFeedbackTimer: ReturnType<typeof setTimeout> | undefined;
  copyButton.addEventListener("click", () => {
    void navigator.clipboard
      ?.writeText(hashValue.textContent ?? "")
      .then(() => {
        copyButton.textContent = "Copied";
        clearTimeout(copyFeedbackTimer);
        copyFeedbackTimer = setTimeout(() => {
          copyButton.textContent = "Copy hash";
        }, COPY_FEEDBACK_MS);
      });
  });

  details.append(hashValue, copyButton);
  container.append(status, details);

  const render = (): void => {
    const state = verification.getState();
    container.hidden = state.status === "pending";
    details.hidden = state.status !== "verified";

    if (state.status === "verifying") {
      delete status.dataset["result"];
      status.textContent = "Verifying…";
    } else if (state.status === "verified") {
      status.dataset["result"] = "VERIFIED";
      status.textContent = "Verified";
      hashValue.textContent = state.hash;
    } else if (state.status === "failed") {
      status.dataset["result"] = "ERR_HASH_MISMATCH";
      status.textContent =
        "ERR_HASH_MISMATCH: the reconstructed payload does not match the sender's hash.";
      logDisplayedError(status.textContent);
    }
  };

  render();
  verification.subscribe(render);
}
