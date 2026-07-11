// Sender screen presentation (see arc42 05_building_block_view.adoc — Sender
// Experience). Composes payload input, settings, review, and the start/stop
// control into the screen shown while Sender mode is active. Logic lives in
// `../` and `../../core`; this module wires those pieces to the DOM. @see
// US-019 onward

import { ERR_EMPTY_PAYLOAD, EmptyPayloadError, type Payload } from "../payload";
import { createPayloadReview, type PayloadReviewController } from "../review";
import { createSenderSettings } from "../settings";
import { createLiveSummary } from "../summary";
import type { AppState } from "../../core/state";
import { logDisplayedError } from "../../ui/error-log";
import { createBroadcastView } from "./broadcast-view";
import { createCalibrationPanel } from "./calibration-panel";
import { createPayloadInput } from "./payload-input";
import { renderPayloadReview } from "./review-panel";
import { renderSettingsPanel } from "./settings-panel";
import { renderLiveSummary } from "./summary-panel";

/**
 * Renders the sender screen into `container`. The start control reads the
 * current payload, surfaces `ERR_EMPTY_PAYLOAD` when nothing has been
 * entered, shows the preflight review (US-021), and once the payload's
 * SHA-256 is ready, begins streaming the interleaved barcode frames
 * (US-024). Pressing the control again while streaming stops (aborts) the
 * loop; starting again afterwards always draws a new, distinct transfer ID
 * (US-025). Choosing New Transfer (`appState.reset()`) clears the payload,
 * review, and broadcast back to a fresh, ready-to-start state (US-062).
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
      // A payload change after a Stop must not leave the previous
      // payload's review/hash/transfer ID on screen, contradicting what is
      // now entered (US-063). A change while still streaming is left
      // alone — Stop is the explicit, deliberate way to end a broadcast.
      if (reviewShown && !broadcastView.isStreaming()) {
        clearReview();
      }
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

  const reviewContainer = document.createElement("div");
  reviewContainer.className = "sender-screen__review";

  const broadcastView = createBroadcastView();

  const startButton = document.createElement("button");
  startButton.type = "button";
  startButton.className = "sender-screen__start";
  startButton.textContent = "Start transfer";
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
    reviewContainer,
    broadcastView.element,
    calibrationPanel.element,
  );

  let unsubscribeReview: (() => void) | undefined;
  /** Whether the preflight review is currently showing content — tracked
   * separately from the DOM so a payload change can tell "nothing to
   * clear yet" apart from "a stale review from before" (US-063). */
  let reviewShown = false;
  /** The most recently issued transfer ID, so a restart (US-025) is
   * guaranteed to draw a genuinely distinct one rather than an
   * overwhelmingly-likely-distinct one. `undefined` until a transfer has
   * been reviewed at least once. */
  let previousTransferId: number | undefined;

  function stopTransfer(): void {
    broadcastView.stop();
    startButton.textContent = "Start transfer";
    // While streaming, the QR element becomes the dominant, easy-to-scan
    // focus (US-069) — this modifier class lets CSS de-emphasize (not
    // hide) payload input and settings rather than the reverse, without
    // this module needing to know any styling details itself.
    container.classList.remove("sender-screen--streaming");
  }

  /** Clears the preflight review region and cancels any pending
   * "begin broadcast once hashed" wait, without touching the payload input
   * or broadcast — shared by the empty-payload path (US-021), a payload
   * change after Stop (US-063), and a full screen reset (US-062). */
  function clearReview(): void {
    unsubscribeReview?.();
    unsubscribeReview = undefined;
    reviewContainer.replaceChildren();
    reviewContainer.removeAttribute("role");
    reviewContainer.removeAttribute("aria-label");
    reviewShown = false;
  }

  async function startTransfer(): Promise<void> {
    try {
      const payload = await payloadInput.readPayload();
      status.dataset["result"] = "ok";
      status.textContent = "";

      const review = createPayloadReview(payload, previousTransferId);
      previousTransferId = review.getState().transferId;
      renderPayloadReview(reviewContainer, review);
      reviewShown = true;

      unsubscribeReview?.();
      unsubscribeReview = beginBroadcastOnceHashed(review, () => {
        const hashStatus = review.getState().hashStatus;
        if (hashStatus.state !== "ready") {
          return;
        }
        broadcastView.start({
          payload,
          settings: settings.getState(),
          transferId: review.getState().transferId,
          hash: hashStatus.hash,
        });
        startButton.textContent = "Stop transfer";
        container.classList.add("sender-screen--streaming");
      });
    } catch (error) {
      if (error instanceof EmptyPayloadError) {
        status.dataset["result"] = ERR_EMPTY_PAYLOAD;
        status.textContent = `Cannot start: ${ERR_EMPTY_PAYLOAD}. Enter text or select a file first.`;
        logDisplayedError(status.textContent);
        clearReview();
        return;
      }
      throw error;
    }
  }

  /**
   * Clears the payload input, live summary, preflight review, and
   * broadcast back to a fresh, ready-to-start state — the sender
   * counterpart of choosing New Transfer (`appState.reset()`). A restart
   * after this is a brand-new session, not a Stop-then-restart (US-025), so
   * `previousTransferId` is cleared too rather than carried over. @see
   * US-062
   */
  function resetScreen(): void {
    stopTransfer();
    payloadInput.clear();
    clearReview();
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
 * Waits for the review's SHA-256 to resolve (US-041), then runs `onReady`
 * once. Runs immediately when the hash is already resolved. Returns an
 * unsubscribe function so a later review can cancel a stale wait.
 */
function beginBroadcastOnceHashed(
  review: PayloadReviewController,
  onReady: () => void,
): () => void {
  if (review.getState().hashStatus.state === "ready") {
    onReady();
    return () => {};
  }
  return review.subscribe((state) => {
    if (state.hashStatus.state === "ready") {
      onReady();
    }
  });
}
