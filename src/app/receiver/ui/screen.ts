// Receiver screen presentation (see arc42 05_building_block_view.adoc —
// Receiver Experience). Requests camera access as soon as Receiver mode is
// active and either shows the live feed or the spec's recovery guidance.
// Logic lives in `../../core/media`; this module wires it to the DOM.
// @see US-030

import {
  CameraAccessDeniedError,
  CameraNotFoundError,
  requestCameraStream,
} from "../../core/media";
import type { AppState } from "../../core/state";

/**
 * Renders the receiver screen into `container`. Camera access is requested
 * the first time `appState`'s mode becomes `"receiver"` (SYS-SI4-001: the
 * request fires on mode activation, not behind an extra "start" step). On
 * success the live feed is shown; on failure the result code and recovery
 * hint are shown instead, with no upload/recorded-media fallback offered.
 * @see US-030
 */
export function renderReceiverScreen(
  container: HTMLElement,
  appState: AppState,
): void {
  container.classList.add("receiver-screen");

  const status = document.createElement("p");
  status.className = "receiver-screen__status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");

  const video = document.createElement("video");
  video.className = "receiver-screen__video";
  video.autoplay = true;
  video.muted = true;
  video.playsInline = true;
  video.hidden = true;

  container.append(status, video);

  let cameraRequested = false;

  const syncCameraRequest = (
    mode: ReturnType<AppState["getState"]>["mode"],
  ): void => {
    if (mode !== "receiver" || cameraRequested) {
      return;
    }
    cameraRequested = true;
    status.textContent = "Requesting camera access…";
    void startCamera();
  };

  syncCameraRequest(appState.getState().mode);
  appState.subscribe((snapshot) => syncCameraRequest(snapshot.mode));

  async function startCamera(): Promise<void> {
    try {
      const stream = await requestCameraStream();
      video.srcObject = stream;
      video.hidden = false;
      status.dataset["result"] = "ok";
      status.textContent =
        "Camera access granted. Point the camera at the sender's screen.";
    } catch (error) {
      if (
        error instanceof CameraAccessDeniedError ||
        error instanceof CameraNotFoundError
      ) {
        status.dataset["result"] = error.code;
        status.textContent = `${error.code}: ${error.message} ${error.recoveryHint}`;
        return;
      }
      throw error;
    }
  }
}
