// Sender barcode broadcast presentation (see arc42 05_building_block_view.adoc
// — Sender Experience). On start it first plays a short 3-2-1 "get ready"
// countdown (`../countdown.ts`) rendered as QR-styled bitmaps in the same box
// and size as the real frames, then runs the timed rendering loop that pulls
// frames from `../broadcast.ts`, renders each as a QR code (`core/codec/qr`),
// and paints it into an `<img>` element. The loop is paced by `setInterval`
// at the selected frame rate, but the actual DOM swap happens inside
// `requestAnimationFrame` so it lands on a safe repaint boundary rather than
// mid-frame (US-024's "render timing" scenario). Logic lives in
// `../broadcast.ts`; this module is presentation only. @see US-024

import { renderModuleMatrix, renderQrFrame } from "../../core/codec/qr";
import { createLogger } from "../../core/log";
import { serializeDataFrame, serializeHeaderFrame } from "../../core/protocol";
import { createBroadcastProgressTracker } from "../broadcast-progress";
import { createFrameStream, type BroadcastFields } from "../broadcast";
import {
  COUNTDOWN_SEQUENCE,
  COUNTDOWN_STEP_MS,
  computeCountdownModules,
  type CountdownDigit,
} from "../countdown";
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
  /** Starts (or restarts) the transfer for `fields`, replacing any prior
   * stream: first the 3-2-1 countdown, then the endless frame loop. */
  start(fields: BroadcastFields): void;
  /** Stops the transfer; cancels any in-progress countdown and halts the
   * frame loop. Safe to call when already stopped. */
  stop(): void;
  /** Whether a transfer is currently active (counting down or streaming). */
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

  // "Get ready" countdown caption (US-024): a short 3-2-1 pre-roll plays in
  // the QR box before the real stream begins, so the sender has a moment to
  // bring the code into view and the receiver can aim and focus before
  // frame 1. The numerals themselves show as QR-styled bitmaps in `image`
  // above; this caption both reassures sighted users the code is not frozen
  // and, via `aria-live`, announces each step to screen readers (the
  // numeral bitmaps carry no accessible text of their own). Deliberately
  // NOT `role="status"`: the sender screen already has status regions, and
  // adding another would make an unscoped `getByRole("status")` ambiguous.
  const countdown = document.createElement("p");
  countdown.className = "broadcast-view__countdown";
  countdown.setAttribute("aria-live", "polite");
  countdown.hidden = true;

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

  element.append(image, countdown, progressView.element, throughput, hint);

  let streaming = false;
  let timerId: ReturnType<typeof setInterval> | undefined;
  let countdownTimerId: ReturnType<typeof setTimeout> | undefined;
  let generation = 0;

  function stop(): void {
    streaming = false;
    image.hidden = true;
    countdown.hidden = true;
    countdown.textContent = "";
    hint.hidden = true;
    progressView.element.hidden = true;
    throughput.hidden = true;
    progressTracker.reset();
    if (timerId !== undefined) {
      clearInterval(timerId);
      timerId = undefined;
    }
    if (countdownTimerId !== undefined) {
      clearTimeout(countdownTimerId);
      countdownTimerId = undefined;
    }
  }

  function start(fields: BroadcastFields): void {
    stop();
    generation += 1;
    const currentGeneration = generation;
    streaming = true;
    image.hidden = false;

    // Play the 3-2-1 "get ready" pre-roll first, then begin the real stream.
    // Each step swaps in a QR-styled countdown bitmap and announces itself;
    // `stop()` (including a restart, which calls `stop()` first) cancels any
    // pending step. Once the countdown finishes, `beginBroadcast` reveals
    // the progress/throughput/hint machinery and starts the frame loop.
    playCountdown(currentGeneration, 0, () => {
      beginBroadcast(fields, currentGeneration);
    });
  }

  function playCountdown(
    gen: number,
    index: number,
    onComplete: () => void,
  ): void {
    if (gen !== generation) {
      return;
    }
    if (index >= COUNTDOWN_SEQUENCE.length) {
      countdown.hidden = true;
      countdown.textContent = "";
      onComplete();
      return;
    }

    const digit = COUNTDOWN_SEQUENCE[index] as CountdownDigit;
    image.src = countdownFrame(digit);
    countdown.hidden = false;
    countdown.textContent = `Get ready — starting in ${digit}…`;

    countdownTimerId = setTimeout(() => {
      playCountdown(gen, index + 1, onComplete);
    }, COUNTDOWN_STEP_MS);
  }

  function beginBroadcast(
    fields: BroadcastFields,
    currentGeneration: number,
  ): void {
    if (currentGeneration !== generation) {
      return;
    }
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

/** Memoized countdown bitmaps: the three digits never change, so each is
 * rasterized once and reused across every transfer. @see US-024 */
const countdownFrames = new Map<CountdownDigit, string>();

function countdownFrame(digit: CountdownDigit): string {
  const cached = countdownFrames.get(digit);
  if (cached !== undefined) {
    return cached;
  }
  const dataUrl = renderModuleMatrix(computeCountdownModules(digit));
  countdownFrames.set(digit, dataUrl);
  return dataUrl;
}

/** Formats a byte-per-second rate for display, e.g. `"1.2 KB/s"`. @see
 * US-064 */
function formatByteRate(bytesPerSecond: number): string {
  if (bytesPerSecond >= 1024) {
    return `${(bytesPerSecond / 1024).toFixed(1)} KB/s`;
  }
  return `${Math.round(bytesPerSecond)} B/s`;
}
