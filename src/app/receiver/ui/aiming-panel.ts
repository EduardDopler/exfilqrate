// Contextual aiming guidance presentation (see arc42
// 05_building_block_view.adoc — Receiver Experience; PRD _Receiver
// Guidance_). Renders a detected/not-detected indicator, a practical hint
// when one can be inferred (US-034's `aiming.ts`), and the decoded sender
// settings (frame rate, ECC level) briefly whenever they change — fading
// out again rather than staying prominently displayed, per the PRD's
// "shown briefly ... should not remain prominent". Logic lives in
// `../aiming.ts`; the timed fade is presentation-only DOM/timer behavior,
// the same category as `sender/ui/broadcast-view.ts`'s own timer loop.
// @see US-034

import type { TransferCollection } from "../collection";
import type { AimingGuidance } from "../aiming";

/** How long a transient sender-settings notice stays visible before fading,
 * in milliseconds. */
const SETTINGS_NOTICE_DURATION_MS = 4000;

/**
 * Renders the aiming guidance panel into `container`, replacing any prior
 * content. @see US-034
 */
export function renderAimingGuidance(
  container: HTMLElement,
  guidance: AimingGuidance,
  collection: TransferCollection,
): void {
  container.replaceChildren();
  container.classList.add("aiming-guidance");
  container.setAttribute("role", "region");
  container.setAttribute("aria-label", "Aiming guidance");

  const detectionStatus = document.createElement("p");
  detectionStatus.className = "aiming-guidance__detection";
  detectionStatus.setAttribute("role", "status");
  detectionStatus.setAttribute("aria-live", "polite");

  const hint = document.createElement("p");
  hint.className = "aiming-guidance__hint";
  hint.hidden = true;

  const settingsNotice = document.createElement("p");
  settingsNotice.className = "aiming-guidance__settings-notice";
  settingsNotice.hidden = true;

  container.append(detectionStatus, hint, settingsNotice);

  const renderGuidance = (): void => {
    const state = guidance.getState();
    detectionStatus.textContent = state.barcodeDetected
      ? "Barcode detected."
      : "Barcode not detected.";
    detectionStatus.dataset["detected"] = String(state.barcodeDetected);

    hint.hidden = state.hint === undefined;
    hint.textContent = state.hint ?? "";
  };

  renderGuidance();
  guidance.subscribe(renderGuidance);

  let lastSettingsKey: string | undefined;
  let settingsNoticeTimer: ReturnType<typeof setTimeout> | undefined;

  const renderSettingsNotice = (): void => {
    const state = collection.getState();
    if (state.status === "waiting") {
      return;
    }
    const { fps, ecc } = state.header;
    const key = `${fps}:${ecc}`;
    if (key === lastSettingsKey) {
      return;
    }
    lastSettingsKey = key;

    settingsNotice.hidden = false;
    settingsNotice.textContent = `Sender settings: ${fps} fps, ECC ${ecc}`;

    if (settingsNoticeTimer !== undefined) {
      clearTimeout(settingsNoticeTimer);
    }
    settingsNoticeTimer = setTimeout(() => {
      settingsNotice.hidden = true;
    }, SETTINGS_NOTICE_DURATION_MS);
  };

  collection.subscribe(renderSettingsNotice);
}
