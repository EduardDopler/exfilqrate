// Receiver-side calibration presentation (see arc42
// 05_building_block_view.adoc — Calibration). Requests its own camera
// stream only when the Calibrator explicitly starts a sweep. Scans training
// frames the same way `receiver/ui/screen.ts` scans protocol frames, but
// feeds plain decoded text directly to `calibration/measurement.ts` — no
// Base64 transport step, since training frames are already plain ASCII
// (US-045). @see US-046, US-049
//
// **Only one camera session runs at a time.** A device is either receiving
// normally or running a calibration sweep, never both — two concurrent
// `getUserMedia` streams on the same device would be wasteful (two active
// hardware sessions) and confusing (two competing video feeds). This module
// therefore never assumes it is the only camera consumer: `onActiveChange`
// lets the caller (`receiver/ui/screen.ts`) pause its own camera before
// calibration requests one, and resume it once calibration releases theirs.

import QrScanner from "qr-scanner";
import { getProtocolVersion } from "../../core/app-info";
import {
  CameraAccessDeniedError,
  CameraNotFoundError,
  requestCameraStream,
} from "../../core/media";
import { logDisplayedError } from "../../ui/error-log";
import {
  ERR_STORAGE_UNAVAILABLE,
  readCalibrationResult,
  writeCalibrationResult,
  type CalibrationStorageRecord,
} from "../../core/storage";
import {
  createCalibrationRun,
  ERR_NO_RELIABLE_CONFIG,
  NO_RELIABLE_CONFIG_GUIDANCE,
  type CalibrationRunSnapshot,
} from "../../calibration/measurement";
import { estimateSweepDurationSeconds } from "../../calibration/sweep";
import { toStorageRecord } from "../../calibration/storage";

/** How often the video feed is scanned for a barcode, in milliseconds.
 * Matches `receiver/ui/screen.ts`'s own scan cadence. */
const SCAN_INTERVAL_MS = 200;

function formatPercent(fraction: number): string {
  return `${Math.round(fraction * 100)}%`;
}

function describeConfiguration(
  configuration: CalibrationRunSnapshot["measurements"][number]["configuration"],
): string {
  const label = configuration.presetName ?? "Custom";
  return `${label} (density ${configuration.densityLevel}, ECC ${configuration.eccLevel}, ${configuration.frameRate} fps)`;
}

/** Formats the stored result (US-047) as UC-09's "reuse" display: shown
 * with its allowed metadata, or the expired/none guidance — always
 * display-only; reusing it means manually picking that preset in Settings
 * (US-022), not an "apply" action here. @see US-048 */
function formatStoredResult(currentProtocolVersion: number): {
  readonly text: string;
  readonly result?: string;
} {
  const outcome = readCalibrationResult(currentProtocolVersion);
  if (outcome.status === "none") {
    return {
      text: "Calibration is optional. No result is stored yet — run a sweep above for a recommendation.",
    };
  }
  if (outcome.status === "expired") {
    return {
      text: "ERR_CALIBRATION_EXPIRED: The stored result no longer matches the current protocol version. Run calibration again.",
      result: "ERR_CALIBRATION_EXPIRED",
    };
  }
  return { text: describeStoredRecord(outcome.record) };
}

function describeStoredRecord(record: CalibrationStorageRecord): string {
  const when = new Date(record.timestamp).toISOString();
  const device = record.deviceLabel ? `, ${record.deviceLabel}` : "";
  const settings =
    record.recommendedPreset === "Custom"
      ? `density ${record.symbolDensity}, ECC ${record.eccLevel}, ${record.frameRate} fps`
      : `the ${record.recommendedPreset} preset`;
  return (
    `Last calibration (${when}${device}, protocol v${record.v}): ` +
    `recommends ${settings} ` +
    `(measured ${formatPercent(record.measuredDecodeRate)} success, up to ~${record.estimatedThroughputBps} B/s).`
  );
}

export interface CalibrationPanelOptions {
  /**
   * Called with `true` right before this panel requests its own camera
   * stream, and with `false` once it releases that stream (a sweep
   * finishes, or its camera request itself fails) — lets the caller stop
   * its own camera session first so only one is ever active at a time.
   */
  onActiveChange?(active: boolean): void;
}

export interface CalibrationPanelController {
  /**
   * Cancels a sweep in progress — discarding partial results and
   * releasing the camera, with no recommendation ever produced (UC-08's
   * minimal guarantee for an interrupted sweep) — and does nothing
   * otherwise. For use when the screen hosting this panel becomes inactive
   * (e.g. the user switches away from Receiver mode) rather than a normal
   * user-initiated "Finish sweep" click. Deliberately does NOT call
   * `onActiveChange(false)`: the caller invoking this already knows its own
   * screen is going inactive too, so resuming its camera would be wrong.
   */
  stopIfRunning(): void;
}

/**
 * Renders the receiver's calibration panel into `container`: a Start/Finish
 * control that requests the camera, scans for training frames, and once
 * finished, shows one prominent recommendation plus an optional table of
 * alternatives — display-only; it never configures the sender. @see US-046,
 * US-049
 */
export function renderCalibrationPanel(
  container: HTMLElement,
  options: CalibrationPanelOptions = {},
): CalibrationPanelController {
  container.classList.add("calibration-panel");
  container.setAttribute("role", "region");
  container.setAttribute("aria-label", "Calibration");

  // A visible heading, not just the `aria-label` above, so Calibration
  // reads as a visually distinct activity at a glance (US-071), not only
  // to assistive technology.
  const heading = document.createElement("h2");
  heading.className = "calibration-panel__heading";
  heading.textContent = "Calibration";

  const status = document.createElement("p");
  status.className = "calibration-panel__status";

  const video = document.createElement("video");
  video.className = "calibration-panel__video";
  video.autoplay = true;
  video.muted = true;
  video.playsInline = true;
  video.hidden = true;

  const startButton = document.createElement("button");
  startButton.type = "button";
  startButton.textContent = "Start calibration";

  const finishButton = document.createElement("button");
  finishButton.type = "button";
  finishButton.textContent = "Finish sweep";
  finishButton.hidden = true;

  // The sender loops its training sequence indefinitely (there is no
  // back-channel telling it when a receiver started watching), so this
  // hint tells the operator the minimum time to wait before finishing to
  // have any chance of seeing every configuration at least once. @see
  // US-045, US-046
  const sweepHint = document.createElement("p");
  sweepHint.className = "calibration-panel__sweep-hint";
  sweepHint.hidden = true;
  sweepHint.textContent = `A full sweep takes about ${Math.ceil(estimateSweepDurationSeconds())}s to loop once. Wait at least that long before finishing for the best chance of seeing every configuration.`;

  const measurementsList = document.createElement("ul");
  measurementsList.className = "calibration-panel__measurements";

  const recommendation = document.createElement("p");
  recommendation.className = "calibration-panel__recommendation";
  recommendation.hidden = true;

  const storageNotice = document.createElement("p");
  storageNotice.className = "calibration-panel__storage-notice";
  storageNotice.hidden = true;

  const storedResult = document.createElement("p");
  storedResult.className = "calibration-panel__stored-result";

  const alternativesDetails = document.createElement("details");
  alternativesDetails.className = "calibration-panel__alternatives";
  alternativesDetails.hidden = true;
  const alternativesSummary = document.createElement("summary");
  alternativesSummary.textContent = "Alternatives";
  const alternativesList = document.createElement("ul");
  alternativesDetails.append(alternativesSummary, alternativesList);

  container.append(
    heading,
    storedResult,
    status,
    video,
    startButton,
    sweepHint,
    finishButton,
    measurementsList,
    recommendation,
    storageNotice,
    alternativesDetails,
  );

  const run = createCalibrationRun();
  let scanTimer: ReturnType<typeof setInterval> | undefined;
  let stream: MediaStream | undefined;

  const renderMeasurements = (state: CalibrationRunSnapshot): void => {
    measurementsList.replaceChildren();
    for (const measurement of state.measurements) {
      const item = document.createElement("li");
      item.textContent = `${describeConfiguration(measurement.configuration)}: ${measurement.framesDecoded}/${measurement.framesExpected} frames (${formatPercent(measurement.measuredDecodeRate)} success), max ~${measurement.theoreticalThroughputBps} B/s`;
      measurementsList.append(item);
    }
  };

  const renderOutcome = (state: CalibrationRunSnapshot): void => {
    if (!state.outcome) {
      recommendation.hidden = true;
      alternativesDetails.hidden = true;
      return;
    }

    if (state.outcome.recommendation.kind === "none-reliable") {
      recommendation.hidden = false;
      recommendation.dataset["result"] = ERR_NO_RELIABLE_CONFIG;
      recommendation.textContent = `${ERR_NO_RELIABLE_CONFIG}: ${NO_RELIABLE_CONFIG_GUIDANCE}`;
      logDisplayedError(recommendation.textContent);
    } else {
      const { measurement } = state.outcome.recommendation;
      recommendation.hidden = false;
      recommendation.removeAttribute("data-result");
      recommendation.textContent =
        state.outcome.recommendation.kind === "preset"
          ? `Recommended: ${state.outcome.recommendation.presetName} preset (measured ${formatPercent(measurement.measuredDecodeRate)} success, up to ~${measurement.theoreticalThroughputBps} B/s).`
          : `Recommended settings: density ${measurement.configuration.densityLevel}, ECC ${measurement.configuration.eccLevel}, ${measurement.configuration.frameRate} fps (measured ${formatPercent(measurement.measuredDecodeRate)} success, up to ~${measurement.theoreticalThroughputBps} B/s). This does not match a named preset.`;
    }

    alternativesList.replaceChildren();
    for (const alternative of state.outcome.alternatives) {
      const item = document.createElement("li");
      item.textContent = `${describeConfiguration(alternative.configuration)}: ${formatPercent(alternative.measuredDecodeRate)} success, max ~${alternative.theoreticalThroughputBps} B/s`;
      alternativesList.append(item);
    }
    alternativesDetails.hidden = false;
  };

  const render = (state: CalibrationRunSnapshot): void => {
    renderMeasurements(state);
    renderOutcome(state);
    finishButton.hidden = state.status !== "sweeping";
    sweepHint.hidden = state.status !== "sweeping";
  };

  run.subscribe(render);
  render(run.getState());

  function refreshStoredResult(): void {
    const stored = formatStoredResult(getProtocolVersion());
    storedResult.textContent = stored.text;
    if (stored.result) {
      storedResult.dataset["result"] = stored.result;
      logDisplayedError(stored.text);
    } else {
      storedResult.removeAttribute("data-result");
    }
  }

  refreshStoredResult();

  function stopCamera(): void {
    if (scanTimer !== undefined) {
      clearInterval(scanTimer);
      scanTimer = undefined;
    }
    for (const track of stream?.getTracks() ?? []) {
      track.stop();
    }
    stream = undefined;
    video.hidden = true;
    video.srcObject = null;
  }

  async function startCalibration(): Promise<void> {
    options.onActiveChange?.(true);
    try {
      stream = await requestCameraStream();
      video.srcObject = stream;
      video.hidden = false;
      status.dataset["result"] = "ok";
      status.textContent = "Camera access granted. Starting sweep…";
      run.start();
      startScanning();
      startButton.hidden = true;
    } catch (error) {
      if (
        error instanceof CameraAccessDeniedError ||
        error instanceof CameraNotFoundError
      ) {
        status.dataset["result"] = error.code;
        status.textContent = `${error.code}: ${error.message} ${error.recoveryHint}`;
        logDisplayedError(status.textContent);
        options.onActiveChange?.(false);
        return;
      }
      options.onActiveChange?.(false);
      throw error;
    }
  }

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
        run.feedFrame(result.data);
      } catch {
        // No barcode found in this frame — the common case while aiming.
      } finally {
        scanning = false;
      }
    };

    scanTimer = setInterval(() => void scanOnce(), SCAN_INTERVAL_MS);
  }

  startButton.addEventListener("click", () => void startCalibration());
  finishButton.addEventListener("click", () => {
    run.finish();
    stopCamera();
    options.onActiveChange?.(false);
    startButton.hidden = false;
    status.textContent = "Sweep finished.";

    storageNotice.hidden = true;
    const outcome = run.getState().outcome;
    if (outcome && outcome.recommendation.kind !== "none-reliable") {
      const record = toStorageRecord(outcome.recommendation, {
        protocolVersion: getProtocolVersion(),
      });
      if (record) {
        const result = writeCalibrationResult(record);
        if (!result.ok) {
          storageNotice.hidden = false;
          storageNotice.dataset["result"] = ERR_STORAGE_UNAVAILABLE;
          storageNotice.textContent = `${ERR_STORAGE_UNAVAILABLE}: Could not save this result locally; default presets remain available.`;
          logDisplayedError(storageNotice.textContent);
        }
        refreshStoredResult();
      }
    }
  });

  return {
    stopIfRunning(): void {
      if (run.getState().status !== "sweeping") {
        return;
      }
      run.cancel();
      stopCamera();
      startButton.hidden = false;
      status.textContent = "";
      status.removeAttribute("data-result");
    },
  };
}
