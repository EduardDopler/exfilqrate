// Receiver decoded goodput presentation (see arc42 05_building_block_view.adoc
// — Receiver Experience). Renders a live bytes-per-second readout derived
// from `../throughput.ts`'s estimator, fed by `TransferCollection`'s own
// decoded-frame counter. Logic lives in `../throughput.ts`/`../collection.ts`;
// this module is presentation only. @see US-064

import type { TransferCollection } from "../collection";
import { createThroughputEstimator } from "../throughput";

/**
 * Renders the decoded-goodput readout into `container`, hidden until a rate
 * can be measured (at least one frame decoded with some time elapsed).
 * Re-baselines its rate measurement whenever a genuinely different
 * transfer's header is being collected (a fresh transfer, or a
 * competing-transfer "switch", US-037), so a new transfer never inherits a
 * stale rate from the one before it. @see US-064
 */
export function renderThroughput(
  container: HTMLElement,
  collection: TransferCollection,
): void {
  container.classList.add("throughput-panel");
  container.hidden = true;

  let estimator = createThroughputEstimator();
  let lastHeaderId: number | undefined;

  const render = (state: ReturnType<TransferCollection["getState"]>): void => {
    if (state.status !== "collecting" && state.status !== "complete") {
      container.hidden = true;
      lastHeaderId = undefined;
      return;
    }

    if (state.header.id !== lastHeaderId) {
      lastHeaderId = state.header.id;
      estimator = createThroughputEstimator();
    }

    const estimate = estimator.update(
      collection.getDecodedFrameCount(),
      state.header.symSz,
    );
    if (estimate.bytesPerSecond === undefined) {
      container.hidden = true;
      return;
    }

    container.hidden = false;
    container.textContent = `Decoded rate: ${formatByteRate(estimate.bytesPerSecond)}`;
  };

  render(collection.getState());
  collection.subscribe(render);
}

/** Formats a byte-per-second rate for display, e.g. `"1.2 KB/s"`. @see
 * US-064 */
function formatByteRate(bytesPerSecond: number): string {
  if (bytesPerSecond >= 1024) {
    return `${(bytesPerSecond / 1024).toFixed(1)} KB/s`;
  }
  return `${Math.round(bytesPerSecond)} B/s`;
}
