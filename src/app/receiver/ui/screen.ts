// Receiver screen presentation (see arc42 05_building_block_view.adoc —
// Receiver Experience). Requests camera access as soon as Receiver mode is
// active and either shows the live feed or the spec's recovery guidance.
// Once granted, scans the video feed for compatible barcodes and feeds
// decoded frames to the transfer collector. Logic lives in
// `../../core/media` and `../collection.ts`; this module wires it to the
// DOM. @see US-030, US-031, US-032

import QrScanner from "qr-scanner";
import { decodeQrFrame } from "../../core/codec/qr";
import { createLogger } from "../../core/log";
import {
  CameraAccessDeniedError,
  CameraNotFoundError,
  requestCameraStream,
} from "../../core/media";
import type { AppState } from "../../core/state";
import { logDisplayedError } from "../../ui/error-log";
import { createTransferCollection } from "../collection";
import { createAimingGuidance } from "../aiming";
import { createProgressEstimator } from "../progress";
import { createProtocolCompatibility } from "../compatibility";
import { createTransferVerification } from "../verification";
import { renderAimingGuidance } from "./aiming-panel";
import { renderCalibrationPanel } from "./calibration-panel";
import { renderConflictPrompt } from "./conflict-panel";
import { renderDelivery } from "./delivery-panel";
import { renderTransferDetection } from "./detection-panel";
import { renderPartialTextPreview } from "./partial-text-panel";
import { renderProgress } from "./progress-panel";
import { renderProgressGrid } from "./progress-grid";
import { renderProtocolCompatibility } from "./compatibility-panel";
import { renderThroughput } from "./throughput-panel";
import { renderVerification } from "./verification-panel";

/** How often the video feed is scanned for a barcode, in milliseconds. */
const SCAN_INTERVAL_MS = 200;

const logger = createLogger("decode");

/**
 * Renders the receiver screen into `container`. Camera access is requested
 * the first time `appState`'s mode becomes `"receiver"` (SYS-SI4-001: the
 * request fires on mode activation, not behind an extra "start" step). On
 * success the live feed is shown and scanning begins automatically — there
 * is no accept step (SI-1 SYS-SI1-003, US-031); on failure the result code
 * and recovery hint are shown instead, with no upload/recorded-media
 * fallback offered. Switching away from Receiver mode releases the camera
 * again (stopping its tracks, not just hiding the video) rather than
 * leaving it running behind the hidden screen; switching back requests a
 * fresh stream. @see US-030, US-031, US-032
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

  const detectionContainer = document.createElement("div");
  detectionContainer.hidden = true;
  const collection = createTransferCollection();
  renderTransferDetection(detectionContainer, collection);

  const protocolCompatibility = createProtocolCompatibility();
  const compatibilityContainer = document.createElement("div");
  renderProtocolCompatibility(compatibilityContainer, protocolCompatibility);

  const progressContainer = document.createElement("div");
  progressContainer.hidden = true;
  renderProgress(progressContainer, collection, createProgressEstimator());
  collection.subscribe((state) => {
    progressContainer.hidden = state.status === "waiting";
  });

  const progressGridContainer = document.createElement("div");
  renderProgressGrid(progressGridContainer, collection);

  const throughputContainer = document.createElement("div");
  renderThroughput(throughputContainer, collection);

  const partialTextContainer = document.createElement("div");
  renderPartialTextPreview(partialTextContainer, collection);

  const conflictContainer = document.createElement("div");
  renderConflictPrompt(conflictContainer, collection);

  const verification = createTransferVerification(collection);
  const verificationContainer = document.createElement("div");
  renderVerification(verificationContainer, verification);

  // On success, the received result becomes the dominant element (US-070):
  // this modifier class lets CSS de-emphasize the now-secondary
  // in-progress panels (detection, grid, throughput, aiming) and give the
  // delivery/verification panels a distinct, celebratory treatment,
  // without any of those panels needing to know about each other.
  const syncVerifiedAppearance = (
    state: ReturnType<typeof verification.getState>,
  ): void => {
    container.classList.toggle(
      "receiver-screen--verified",
      state.status === "verified",
    );
  };
  syncVerifiedAppearance(verification.getState());
  verification.subscribe(syncVerifiedAppearance);

  const deliveryContainer = document.createElement("div");
  renderDelivery(deliveryContainer, collection, verification);

  const aimingGuidance = createAimingGuidance();
  const aimingContainer = document.createElement("div");
  renderAimingGuidance(aimingContainer, aimingGuidance, collection);

  const calibrationContainer = document.createElement("div");
  const calibrationPanel = renderCalibrationPanel(calibrationContainer, {
    onActiveChange: (active) => (active ? pauseReceiving() : resumeReceiving()),
  });

  container.append(
    status,
    video,
    detectionContainer,
    compatibilityContainer,
    progressContainer,
    progressGridContainer,
    throughputContainer,
    partialTextContainer,
    conflictContainer,
    verificationContainer,
    deliveryContainer,
    aimingContainer,
    calibrationContainer,
  );

  let cameraRequested = false;
  let mediaStream: MediaStream | undefined;
  let scanIntervalId: ReturnType<typeof setInterval> | undefined;

  /**
   * Requests the camera on entering Receiver mode, and releases it again
   * (and cancels any in-progress calibration sweep, which owns the camera
   * instead while it runs) on leaving — a camera left running behind the
   * hidden screen after switching to Sender mode would be a silent,
   * unnecessary hardware/privacy leak. Re-entering Receiver mode later
   * requests a fresh stream from scratch. @see US-030
   */
  const syncCameraForMode = (
    mode: ReturnType<AppState["getState"]>["mode"],
  ): void => {
    if (mode === "receiver") {
      if (cameraRequested) {
        return;
      }
      cameraRequested = true;
      status.textContent = "Requesting camera access…";
      void startCamera();
      return;
    }

    calibrationPanel.stopIfRunning();
    if (cameraRequested) {
      cameraRequested = false;
      releaseCamera();
    }
  };

  syncCameraForMode(appState.getState().mode);
  appState.subscribe((snapshot) => syncCameraForMode(snapshot.mode));

  /**
   * Clears every piece of per-transfer receiver state back to its initial,
   * ready-to-receive shape — the receiver counterpart of the sender
   * screen's own reset, both driven by the same New Transfer action
   * (`appState.reset()` sets `mode` to `null`). Each controller's own
   * `reset()` renotifies its already-wired panel, so nothing here needs to
   * touch the DOM directly. @see US-062
   */
  const resetReceiverState = (): void => {
    collection.reset();
    verification.reset();
    protocolCompatibility.reset();
  };

  appState.subscribe((snapshot) => {
    if (snapshot.mode === null) {
      resetReceiverState();
    }
  });

  /**
   * Turns the camera off once a transfer reaches `"verified"`: the live
   * preview is no longer needed once the delivery controls are showing,
   * and leaving the camera running would be a needless privacy/battery
   * cost. Guarded so it fires only once per successful transfer —
   * `startCamera` re-arms the guard whenever a fresh stream starts, which
   * always happens before this could fire again (re-entering Receiver mode
   * after New Transfer, US-062). @see US-065
   */
  let releasedForSuccess = false;
  const releaseCameraOnVerified = (
    state: ReturnType<typeof verification.getState>,
  ): void => {
    if (state.status !== "verified" || releasedForSuccess) {
      return;
    }
    releasedForSuccess = true;
    releaseCamera();
    status.dataset["result"] = "ok";
    status.textContent =
      "Transfer verified. Camera released — see the delivered result below.";
  };
  releaseCameraOnVerified(verification.getState());
  verification.subscribe(releaseCameraOnVerified);

  async function startCamera(): Promise<void> {
    try {
      const stream = await requestCameraStream();
      releasedForSuccess = false;
      mediaStream = stream;
      video.srcObject = stream;
      video.hidden = false;
      status.dataset["result"] = "ok";
      status.textContent =
        "Camera access granted. Point the camera at the sender's screen.";
      detectionContainer.hidden = false;
      startScanning();
    } catch (error) {
      if (
        error instanceof CameraAccessDeniedError ||
        error instanceof CameraNotFoundError
      ) {
        status.dataset["result"] = error.code;
        status.textContent = `${error.code}: ${error.message} ${error.recoveryHint}`;
        logDisplayedError(status.textContent);
        return;
      }
      throw error;
    }
  }

  /**
   * Stops scanning and releases the media stream's tracks — actually
   * turning the camera hardware off, not just hiding the `<video>` — and
   * hides the video element. A no-op if no stream is currently held (e.g.
   * access was denied, or it was already released). Shared by both the
   * "calibration owns the camera now" pause and the "left Receiver mode"
   * teardown; callers set their own status text afterward.
   */
  function releaseCamera(): void {
    if (scanIntervalId !== undefined) {
      clearInterval(scanIntervalId);
      scanIntervalId = undefined;
    }
    if (mediaStream === undefined) {
      return;
    }
    for (const track of mediaStream.getTracks()) {
      track.stop();
    }
    mediaStream = undefined;
    video.hidden = true;
    video.srcObject = null;
  }

  /**
   * Releases the receiving camera while a calibration sweep is running
   * (`CalibrationPanelOptions.onActiveChange`) — a device either receives
   * normally or calibrates, never both, so only one `getUserMedia` session
   * is ever active.
   */
  function pauseReceiving(): void {
    releaseCamera();
    status.dataset["result"] = "ok";
    status.textContent = "Camera paused while calibration is running.";
  }

  /** Re-requests the receiving camera once a calibration sweep ends,
   * resuming normal scanning. Since permission was already granted, this
   * resolves immediately with no further prompt. */
  function resumeReceiving(): void {
    status.textContent = "Requesting camera access…";
    void startCamera();
  }

  /**
   * Repeatedly scans the live video feed for a barcode and feeds any
   * decoded content to the transfer detector. Uses `QrScanner.scanImage`
   * (not the `QrScanner` instance's own camera management) since the video
   * stream is already granted and attached by `startCamera` above — letting
   * `QrScanner` request its own `getUserMedia` stream too would conflict
   * with US-030's camera-access flow. A single reused `qrEngine` (worker or
   * native `BarcodeDetector`) and canvas keep repeated scans cheap. @see
   * US-031
   */
  function startScanning(): void {
    const qrEnginePromise = QrScanner.createQrEngine();
    const scanCanvas = document.createElement("canvas");
    // Pre-create the 2D context so it's the one qr-scanner's internal
    // `getContext("2d", { alpha: false })` call reuses (a canvas's context
    // is fixed on first creation). `willReadFrequently` hints the browser to
    // keep this canvas on the CPU, since every scan reads it back via
    // `getImageData` in qr-scanner's non-`BarcodeDetector` fallback path.
    scanCanvas.getContext("2d", { alpha: false, willReadFrequently: true });
    let scanning = false;

    const scanOnce = async (): Promise<void> => {
      if (scanning) {
        return;
      }
      scanning = true;
      try {
        const qrEngine = await qrEnginePromise;
        const result = await QrScanner.scanImage(video, {
          qrEngine,
          canvas: scanCanvas,
          returnDetailedScanResult: true,
        });
        aimingGuidance.recordScanAttempt(true);
        const bytes = decodeQrFrame(result.data);
        if (bytes) {
          protocolCompatibility.feedFrame(bytes);
          collection.feedFrame(bytes);
        } else {
          logger.log("frame-decode-failed", {
            approxTextLength: result.data.length,
          });
        }
      } catch {
        // No barcode found in this frame — the common case while aiming.
        aimingGuidance.recordScanAttempt(false);
      } finally {
        scanning = false;
      }
    };

    scanIntervalId = setInterval(() => void scanOnce(), SCAN_INTERVAL_MS);
  }
}
