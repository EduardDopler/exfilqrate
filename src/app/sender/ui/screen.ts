// Sender screen presentation (see arc42 05_building_block_view.adoc — Sender
// Experience). Composes payload input, settings, and the start control into the
// screen shown while Sender mode is active. Logic lives in `../` and `../../core`;
// this module wires those pieces to the DOM. @see US-019 onward

import { ERR_EMPTY_PAYLOAD, EmptyPayloadError } from "../payload";
import { createSenderSettings } from "../settings";
import { createPayloadInput } from "./payload-input";
import { renderSettingsPanel } from "./settings-panel";

/**
 * Renders the sender screen into `container`. The start control reads the
 * current payload and surfaces `ERR_EMPTY_PAYLOAD` when nothing has been
 * entered; broadcasting the stream itself arrives with US-024. @see US-019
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

  const startButton = document.createElement("button");
  startButton.type = "button";
  startButton.className = "sender-screen__start";
  startButton.textContent = "Start transfer";
  startButton.addEventListener("click", () => {
    void startTransfer();
  });

  container.append(startButton, status);

  async function startTransfer(): Promise<void> {
    try {
      const payload = await payloadInput.readPayload();
      status.dataset["result"] = "ok";
      status.textContent = `Payload ready (${payload.byteSize} bytes).`;
    } catch (error) {
      if (error instanceof EmptyPayloadError) {
        status.dataset["result"] = ERR_EMPTY_PAYLOAD;
        status.textContent = `Cannot start: ${ERR_EMPTY_PAYLOAD}. Enter text or select a file first.`;
        return;
      }
      throw error;
    }
  }
}
