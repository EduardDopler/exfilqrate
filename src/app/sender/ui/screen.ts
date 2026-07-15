// Sender screen presentation (see arc42 05_building_block_view.adoc — Sender
// Experience). Composes payload input, settings, the live payload summary,
// and the start/stop control into the screen shown while Sender mode is
// active. Logic lives in `../` and `../../core`; this module wires those
// pieces to the DOM. @see US-019 onward

import { ERR_EMPTY_PAYLOAD, EmptyPayloadError, type Payload } from "../payload";
import { createSenderSettings } from "../settings";
import { createLiveSummary } from "../summary";
import type { AppState } from "../../core/state";
import { logDisplayedError } from "../../ui/error-log";
import { createBroadcastView } from "./broadcast-view";
import { createCalibrationPanel } from "./calibration-panel";
import { createPayloadInput } from "./payload-input";
import { renderSettingsPanel } from "./settings-panel";
import { renderLiveSummary } from "./summary-panel";

/**
 * Renders the sender screen into `container`. The start control reads the
 * current payload, surfaces `ERR_EMPTY_PAYLOAD` when nothing has been
 * entered, draws a fresh transfer ID and begins hashing the payload
 * (US-021), and once that hash is ready, begins streaming the interleaved
 * barcode frames (US-024). Pressing the control again while streaming
 * stops (aborts) the loop; starting again afterwards always draws a new,
 * distinct transfer ID (US-025). Choosing New Transfer (`appState.reset()`)
 * clears the payload, summary, and broadcast back to a fresh,
 * ready-to-start state (US-062).
 * @see US-019
 */
export function renderSenderScreen(
  container: HTMLElement,
  appState: AppState,
): void {
  container.classList.add("sender-screen");

  const settings = createSenderSettings();

  const liveSummary = createLiveSummary(() => settings.getState());
  const summaryContainer = document.createElement("div");
  summaryContainer.className = "sender-screen__summary";
  renderLiveSummary(summaryContainer, liveSummary);

  let currentPayload: Payload | undefined;
  const payloadInput = createPayloadInput({
    onChange: (payload) => {
      currentPayload = payload;
      liveSummary.update(payload);
    },
  });
  container.append(payloadInput.element, summaryContainer);

  // A settings change (e.g. a different preset) shifts the derived chunk
  // size and duration estimate — re-summarize the already-entered payload
  // so the figures never fall out of sync with the active settings.
  settings.subscribe(() => liveSummary.update(currentPayload));

  const settingsContainer = document.createElement("div");
  container.append(settingsContainer);
  renderSettingsPanel(settingsContainer, settings);

  const status = document.createElement("p");
  status.className = "sender-screen__status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");

  const broadcastView = createBroadcastView();

  const startButton = document.createElement("button");
  startButton.type = "button";
  startButton.className = "sender-screen__start";
  startButton.textContent = "Start Transfer";
  startButton.addEventListener("click", () => {
    if (broadcastView.isStreaming()) {
      stopTransfer();
      return;
    }
    void startTransfer();
  });

  const calibrationPanel = createCalibrationPanel();

  container.append(
    startButton,
    status,
    broadcastView.element,
    calibrationPanel.element,
  );

  let unsubscribeBeginBroadcast: (() => void) | undefined;
  /** The most recently issued transfer ID, so a restart (US-025) is
   * guaranteed to draw a genuinely distinct one rather than an
   * overwhelmingly-likely-distinct one. `undefined` until a transfer has
   * been started at least once. */
  let previousTransferId: number | undefined;

  function stopTransfer(): void {
    broadcastView.stop();
    startButton.textContent = "Start Transfer";
    // While streaming, the QR element becomes the dominant, easy-to-scan
    // focus (US-069) — this modifier class lets CSS de-emphasize (not
    // hide) payload input and settings rather than the reverse, without
    // this module needing to know any styling details itself.
    container.classList.remove("sender-screen--streaming");
  }

  async function startTransfer(): Promise<void> {
    try {
      const payload = await payloadInput.readPayload();
      status.dataset["result"] = "ok";
      status.textContent = "";

      // Ensure the summary reflects exactly this payload before drawing a
      // transfer ID and hashing it — covers the rare case where Start is
      // pressed before the (asynchronous, file-read) live summary has
      // caught up with the latest selection.
      liveSummary.update(payload);
      const transferId = liveSummary.beginTransfer(previousTransferId);
      previousTransferId = transferId;

      unsubscribeBeginBroadcast?.();
      unsubscribeBeginBroadcast = beginBroadcastOnceHashed(liveSummary, () => {
        const state = liveSummary.getState();
        if (
          state.status !== "ready" ||
          state.transfer?.hashStatus.state !== "ready"
        ) {
          return;
        }
        broadcastView.start({
          payload,
          settings: settings.getState(),
          transferId,
          hash: state.transfer.hashStatus.hash,
        });
        startButton.textContent = "Stop Transfer";
        container.classList.add("sender-screen--streaming");
      });
    } catch (error) {
      if (error instanceof EmptyPayloadError) {
        status.dataset["result"] = ERR_EMPTY_PAYLOAD;
        status.textContent = `Cannot start: ${ERR_EMPTY_PAYLOAD}. Enter text or select a file first.`;
        logDisplayedError(status.textContent);
        return;
      }
      throw error;
    }
  }

  /**
   * Clears the payload input, live summary, and broadcast back to a fresh,
   * ready-to-start state — the sender counterpart of choosing New Transfer
   * (`appState.reset()`). A restart after this is a brand-new session, not
   * a Stop-then-restart (US-025), so `previousTransferId` is cleared too
   * rather than carried over. @see US-062
   */
  function resetScreen(): void {
    stopTransfer();
    payloadInput.clear();
    previousTransferId = undefined;
    status.textContent = "";
    delete status.dataset["result"];
  }

  appState.subscribe((snapshot) => {
    if (snapshot.mode === null) {
      resetScreen();
    }
  });
}

/**
 * Waits for a begun transfer's own hash to resolve (US-041), then runs
 * `onReady` once. Runs immediately when the hash is already resolved.
 * Returns an unsubscribe function so a later transfer can cancel a stale
 * wait.
 */
function beginBroadcastOnceHashed(
  liveSummary: ReturnType<typeof createLiveSummary>,
  onReady: () => void,
): () => void {
  const isReady = (state: ReturnType<typeof liveSummary.getState>): boolean =>
    state.status === "ready" && state.transfer?.hashStatus.state === "ready";

  if (isReady(liveSummary.getState())) {
    onReady();
    return () => {};
  }

  // A one-shot wait: once the hash is ready and `onReady` has fired,
  // unsubscribe immediately. Without this, the live preview's own
  // (unrelated) debounced digest can still settle later — e.g. after the
  // broadcast has already started or even been stopped — and its notify
  // would otherwise be seen here too, since a begun transfer's `transfer`
  // field is deliberately preserved across preview updates; without
  // unsubscribing, that stray notify would satisfy `isReady` again and
  // incorrectly restart the broadcast.
  let unsubscribe: () => void = () => {};
  unsubscribe = liveSummary.subscribe((current) => {
    if (isReady(current)) {
      unsubscribe();
      onReady();
    }
  });
  return unsubscribe;
}
