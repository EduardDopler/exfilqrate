// Sender screen presentation (see arc42 05_building_block_view.adoc — Sender
// Experience). Composes payload input, settings, and the start control into the
// screen shown while Sender mode is active. Logic lives in `../` and `../../core`;
// this module wires those pieces to the DOM. @see US-019 onward

import { ERR_EMPTY_PAYLOAD, EmptyPayloadError } from "../payload";
import { createPayloadReview } from "../review";
import { createSenderSettings } from "../settings";
import { createPayloadInput } from "./payload-input";
import { renderPayloadReview } from "./review-panel";
import { renderSettingsPanel } from "./settings-panel";

/**
 * Renders the sender screen into `container`. The start control reads the
 * current payload, surfaces `ERR_EMPTY_PAYLOAD` when nothing has been
 * entered, and otherwise shows the preflight review (US-021); broadcasting
 * the stream itself arrives with US-024. @see US-019
 */
export function renderSenderScreen(container: HTMLElement): void {
  container.classList.add("sender-screen");

  const payloadInput = createPayloadInput();
  container.append(payloadInput.element);

  const settings = createSenderSettings();
  const settingsContainer = document.createElement("div");
  container.append(settingsContainer);
  renderSettingsPanel(settingsContainer, settings);

  const status = document.createElement("p");
  status.className = "sender-screen__status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");

  const reviewContainer = document.createElement("div");
  reviewContainer.className = "sender-screen__review";

  const startButton = document.createElement("button");
  startButton.type = "button";
  startButton.className = "sender-screen__start";
  startButton.textContent = "Start transfer";
  startButton.addEventListener("click", () => {
    void startTransfer();
  });

  container.append(startButton, status, reviewContainer);

  async function startTransfer(): Promise<void> {
    try {
      const payload = await payloadInput.readPayload();
      status.dataset["result"] = "ok";
      status.textContent = "";
      renderPayloadReview(reviewContainer, createPayloadReview(payload));
    } catch (error) {
      if (error instanceof EmptyPayloadError) {
        status.dataset["result"] = ERR_EMPTY_PAYLOAD;
        status.textContent = `Cannot start: ${ERR_EMPTY_PAYLOAD}. Enter text or select a file first.`;
        reviewContainer.replaceChildren();
        reviewContainer.removeAttribute("role");
        reviewContainer.removeAttribute("aria-label");
        return;
      }
      throw error;
    }
  }
}
