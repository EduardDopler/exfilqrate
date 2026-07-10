// Sender barcode broadcast presentation (see arc42 05_building_block_view.adoc
// — Sender Experience). Runs the timed rendering loop that pulls frames from
// `../broadcast.ts`, renders each as a QR code (`core/codec/qr`), and paints
// it into an `<img>` element. The loop is paced by `setInterval` at the
// selected frame rate, but the actual DOM swap happens inside
// `requestAnimationFrame` so it lands on a safe repaint boundary rather than
// mid-frame (US-024's "render timing" scenario). Logic lives in
// `../broadcast.ts`; this module is presentation only. @see US-024

import { renderQrFrame } from "../../core/codec/qr";
import { createLogger } from "../../core/log";
import { serializeDataFrame, serializeHeaderFrame } from "../../core/protocol";
import { createBroadcastProgressTracker } from "../broadcast-progress";
import { createFrameStream, type BroadcastFields } from "../broadcast";
import {
  createReceiverMayBeDoneTracker,
  estimateTransferSeconds,
  RECEIVER_MAY_BE_DONE_HINT_TEXT,
} from "../estimate";
import { sourceSymbolCount } from "../settings";
import { offeredByteRate } from "../throughput";
import { createBroadcastProgressView } from "./broadcast-progress-panel";

const logger = createLogger("encode");

export interface BroadcastView {
  readonly element: HTMLElement;
  /** Starts (or restarts) the loop for `fields`, replacing any prior stream. */
  start(fields: BroadcastFields): void;
  /** Stops the loop; no further frames render. Safe to call when already
   * stopped. */
  stop(): void;
  /** Whether the loop is currently emitting frames. */
  isStreaming(): boolean;
}

/**
 * Builds a broadcast view: an `<img>` that cycles through the transfer's QR
 * frames once started, continuing until `stop()` is called — the loop never
 * decides on its own that the receiver is done (US-024). @see US-024
 */
export function createBroadcastView(): BroadcastView {
  const element = document.createElement("div");
  element.className = "broadcast-view";

  const image = document.createElement("img");
  image.className = "broadcast-view__frame";
  image.alt = "Barcode transmission in progress";
  // No frame exists yet before the first `start()`, so hide the element
  // rather than show a broken-image icon (empty `src`) with its alt text
  // visible while no transfer is running.
  image.hidden = true;

  // Unobtrusive "receiver may be done" hint (US-026): hidden until the
  // theoretical preflight estimate, plus its ~20% overrun margin, has
  // elapsed since streaming began. Never implies the transfer definitely
  // succeeded — wording makes clear only the receiver can confirm that.
  const hint = document.createElement("p");
  hint.className = "broadcast-view__hint";
  hint.setAttribute("role", "status");
  hint.setAttribute("aria-live", "polite");
  hint.textContent = RECEIVER_MAY_BE_DONE_HINT_TEXT;
  hint.hidden = true;

  const progressTracker = createBroadcastProgressTracker();
  const progressView = createBroadcastProgressView(progressTracker);
  // No transfer is running yet before the first `start()`, so hide the
  // gauge rather than show an empty, meaningless progress bar.
  progressView.element.hidden = true;

  // Offered byte rate (US-064): a nominal figure derived from settings, NOT
  // measured goodput and NOT necessarily what the receiver can decode —
  // labelled explicitly as "offered" so it is never mistaken for confirmed
  // throughput.
  const throughput = document.createElement("p");
  throughput.className = "broadcast-view__throughput";
  throughput.hidden = true;

  element.append(image, progressView.element, throughput, hint);

  let streaming = false;
  let timerId: ReturnType<typeof setInterval> | undefined;
  let generation = 0;

  function stop(): void {
    streaming = false;
    image.hidden = true;
    hint.hidden = true;
    progressView.element.hidden = true;
    throughput.hidden = true;
    progressTracker.reset();
    if (timerId !== undefined) {
      clearInterval(timerId);
      timerId = undefined;
    }
  }

  function start(fields: BroadcastFields): void {
    stop();
    generation += 1;
    const currentGeneration = generation;
    streaming = true;
    image.hidden = false;
    progressView.element.hidden = false;
    throughput.hidden = false;
    throughput.textContent = `Offered rate: ~${formatByteRate(offeredByteRate(fields.settings))} (not the receiver's confirmed rate)`;

    const frames = createFrameStream(fields);
    const intervalMs = 1000 / fields.settings.frameRate;
    const totalSourceSymbols = sourceSymbolCount(
      fields.payload.byteSize,
      fields.settings.densityLevel,
      fields.settings.eccLevel,
    );
    let rendering = false;

    const hintTracker = createReceiverMayBeDoneTracker(
      estimateTransferSeconds(fields.payload.byteSize, fields.settings),
    );

    const renderNext = (): void => {
      if (rendering || currentGeneration !== generation) {
        return;
      }
      if (hintTracker.update()) {
        hint.hidden = false;
      }
      rendering = true;

      const next = frames.next().value;
      const bytes =
        next.t === "H" ? serializeHeaderFrame(next) : serializeDataFrame(next);

      if (next.t === "D") {
        progressTracker.recordDataFrame(next.seq, totalSourceSymbols);
      }

      renderQrFrame(bytes, {
        version: fields.settings.densityLevel,
        errorCorrectionLevel: fields.settings.eccLevel,
      })
        .then((dataUrl) => {
          if (currentGeneration !== generation) {
            return;
          }
          requestAnimationFrame(() => {
            image.src = dataUrl;
          });
        })
        .catch(() => {
          // A frame that does not fit the chosen QR capacity (e.g. a
          // high-degree repair symbol; see US-024's carry-forward notes) is
          // skipped rather than halting the stream: the fountain codec
          // supplies an endless supply of symbols, so losing one never
          // blocks progress and the sender never assumes the receiver needs
          // that exact symbol.
          logger.log("frame-encode-failed", {
            frameType: next.t,
            byteLength: bytes.byteLength,
          });
        })
        .finally(() => {
          rendering = false;
        });
    };

    renderNext();
    timerId = setInterval(renderNext, intervalMs);
  }

  return {
    element,
    start,
    stop,
    isStreaming: () => streaming,
  };
}

/** Formats a byte-per-second rate for display, e.g. `"1.2 KB/s"`. @see
 * US-064 */
function formatByteRate(bytesPerSecond: number): string {
  if (bytesPerSecond >= 1024) {
    return `${(bytesPerSecond / 1024).toFixed(1)} KB/s`;
  }
  return `${Math.round(bytesPerSecond)} B/s`;
}
