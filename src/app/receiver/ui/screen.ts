// Receiver screen presentation (see arc42 05_building_block_view.adoc —
// Receiver Experience). Requests camera access as soon as Receiver mode is
// active and either shows the live feed or the spec's recovery guidance.
// Once granted, scans the video feed for compatible barcodes and feeds
// decoded frames to the transfer collector. Logic lives in
// `../../core/media` and `../collection.ts`; this module wires it to the
// DOM. @see US-030, US-031, US-032

import QrScanner from "qr-scanner";
import { decodeQrFrame } from "../../core/codec/qr";
import {
  CameraAccessDeniedError,
  CameraNotFoundError,
  requestCameraStream,
} from "../../core/media";
import type { AppState } from "../../core/state";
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
import { renderVerification } from "./verification-panel";

/** How often the video feed is scanned for a barcode, in milliseconds. */
const SCAN_INTERVAL_MS = 200;

/**
 * Renders the receiver screen into `container`. Camera access is requested
 * the first time `appState`'s mode becomes `"receiver"` (SYS-SI4-001: the
 * request fires on mode activation, not behind an extra "start" step). On
 * success the live feed is shown and scanning begins automatically — there
 * is no accept step (SI-1 SYS-SI1-003, US-031); on failure the result code
 * and recovery hint are shown instead, with no upload/recorded-media
 * fallback offered. @see US-030, US-031, US-032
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

  const partialTextContainer = document.createElement("div");
  renderPartialTextPreview(partialTextContainer, collection);

  const conflictContainer = document.createElement("div");
  renderConflictPrompt(conflictContainer, collection);

  const verification = createTransferVerification(collection);
  const verificationContainer = document.createElement("div");
  renderVerification(verificationContainer, verification);

  const deliveryContainer = document.createElement("div");
  renderDelivery(deliveryContainer, collection, verification);

  const aimingGuidance = createAimingGuidance();
  const aimingContainer = document.createElement("div");
  renderAimingGuidance(aimingContainer, aimingGuidance, collection);

  const calibrationContainer = document.createElement("div");
  renderCalibrationPanel(calibrationContainer, {
    onActiveChange: (active) => (active ? pauseReceiving() : resumeReceiving()),
  });

  container.append(
    status,
    video,
    detectionContainer,
    compatibilityContainer,
    progressContainer,
    progressGridContainer,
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
        return;
      }
      throw error;
    }
  }

  /**
   * Releases the receiving camera and stops scanning while a calibration
   * sweep is running (`CalibrationPanelOptions.onActiveChange`) — a device
   * either receives normally or calibrates, never both, so only one
   * `getUserMedia` session is ever active. A no-op if receiving was never
   * actually granted a stream (e.g. still showing a denial message).
   */
  function pauseReceiving(): void {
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
