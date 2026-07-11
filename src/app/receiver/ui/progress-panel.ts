// Progress and ETA presentation (see arc42 05_building_block_view.adoc —
// Receiver Experience; SI-5). Renders percentage complete and an estimated
// remaining time, warning when the estimate exceeds one minute
// (SYS-SI5-004). Shows nothing until collection has actually started (there
// is no progress to report while merely waiting for a transfer). Logic
// lives in `../progress.ts`; this module is presentation only. @see US-033

import type { TransferCollection } from "../collection";
import type { ProgressEstimate, ProgressEstimator } from "../progress";

/**
 * Renders the progress/ETA panel into `container`, replacing any prior
 * content, and re-renders every time `collection` notifies a change.
 * @see US-033
 */
export function renderProgress(
  container: HTMLElement,
  collection: TransferCollection,
  estimator: ProgressEstimator,
): void {
  container.replaceChildren();
  container.classList.add("progress-panel");
  container.setAttribute("role", "region");
  container.setAttribute("aria-label", "Transfer progress");

  const percentage = document.createElement("p");
  percentage.className = "progress-panel__percentage";
  percentage.setAttribute("role", "status");
  percentage.setAttribute("aria-live", "polite");

  const warning = document.createElement("p");
  warning.className = "progress-panel__warning";
  warning.setAttribute("role", "alert");
  warning.hidden = true;

  container.append(percentage, warning);

  const render = (): void => {
    const { fraction } = collection.getProgress();
    const estimate: ProgressEstimate = estimator.update(fraction);

    const percentComplete = Math.round(estimate.fraction * 100);
    percentage.textContent = `${percentComplete}% complete${etaText(estimate.etaSeconds)}`;

    warning.hidden = !estimate.warnLongEstimate;
    warning.textContent = estimate.warnLongEstimate
      ? "This transfer is estimated to take longer than a minute."
      : "";
  };

  render();
  collection.subscribe(render);
}

function etaText(etaSeconds: number | undefined): string {
  if (etaSeconds === undefined) {
    return " — estimating time remaining…";
  }
  if (etaSeconds <= 0) {
    return "";
  }
  const seconds = Math.ceil(etaSeconds);
  return ` — about ${seconds}s remaining`;
}
