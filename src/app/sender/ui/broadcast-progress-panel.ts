// Visual sender broadcast progress presentation (see arc42
// 05_building_block_view.adoc — Sender Experience). Renders the gauge built
// by `../broadcast-progress.ts`: a primary gauge that fills across the
// systematic pass, and a small looping "lap" gauge once the repair phase
// begins, so the indicator never appears stuck once the systematic pass is
// full. Detailed numbers are offered via `title` tooltips on request, not
// shown as the primary content (US-061's "mostly visual" requirement).
// Logic lives in `../broadcast-progress.ts`; this module is presentation
// only. Visual styling/theming is EPIC-12's job — this only establishes the
// semantic structure and the values driving it. @see US-061

import type {
  BroadcastProgressSnapshot,
  BroadcastProgressTracker,
} from "../broadcast-progress";

export interface BroadcastProgressView {
  readonly element: HTMLElement;
}

/**
 * Renders the broadcast progress gauge into a freshly built element,
 * subscribing to `tracker` for live updates. @see US-061
 */
export function createBroadcastProgressView(
  tracker: BroadcastProgressTracker,
): BroadcastProgressView {
  const element = document.createElement("div");
  element.className = "broadcast-progress";
  // Explicitly labelled as sender-side broadcast progress, never as a
  // measure of the receiver's completion (US-061's "clearly sender-side"
  // scenario) — the receiver needs k + overhead symbols and may finish
  // mid-lap or need several laps, which this gauge cannot know.
  element.setAttribute("role", "group");
  element.setAttribute(
    "aria-label",
    "Sender broadcast progress (not the receiver's progress)",
  );

  const systematicGauge = document.createElement("progress");
  systematicGauge.className = "broadcast-progress__systematic";
  systematicGauge.max = 1;
  systematicGauge.value = 0;

  const repairIndicator = document.createElement("div");
  repairIndicator.className = "broadcast-progress__repair";
  repairIndicator.hidden = true;

  const repairGauge = document.createElement("progress");
  repairGauge.className = "broadcast-progress__repair-gauge";
  repairGauge.max = 1;
  repairGauge.value = 0;

  const lapLabel = document.createElement("span");
  lapLabel.className = "broadcast-progress__lap";

  repairIndicator.append(repairGauge, lapLabel);
  element.append(systematicGauge, repairIndicator);

  const render = (state: BroadcastProgressSnapshot): void => {
    if (state.phase === "systematic") {
      systematicGauge.value = state.fraction;
      systematicGauge.title = `${state.shown} of ${state.total} source symbols shown`;
      repairIndicator.hidden = true;
      return;
    }

    // The systematic pass is behind us — the primary gauge stays full
    // rather than reverting, since every source symbol has genuinely been
    // shown at least once.
    systematicGauge.value = 1;
    systematicGauge.title = `${state.total} of ${state.total} source symbols shown`;
    repairIndicator.hidden = false;
    repairGauge.value = state.lapFraction;
    lapLabel.textContent = `Repair lap ${state.lap}`;
  };

  render(tracker.getState());
  tracker.subscribe(render);

  return { element };
}
