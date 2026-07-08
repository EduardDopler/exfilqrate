// Sender barcode broadcast presentation (see arc42 05_building_block_view.adoc
// — Sender Experience). Runs the timed rendering loop that pulls frames from
// `../broadcast.ts`, renders each as a QR code (`core/codec/qr`), and paints
// it into an `<img>` element. The loop is paced by `setInterval` at the
// selected frame rate, but the actual DOM swap happens inside
// `requestAnimationFrame` so it lands on a safe repaint boundary rather than
// mid-frame (US-024's "render timing" scenario). Logic lives in
// `../broadcast.ts`; this module is presentation only. @see US-024

import { renderQrFrame } from "../../core/codec/qr";
import { serializeDataFrame, serializeHeaderFrame } from "../../core/protocol";
import { createFrameStream, type BroadcastFields } from "../broadcast";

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
  element.append(image);

  let streaming = false;
  let timerId: ReturnType<typeof setInterval> | undefined;
  let generation = 0;

  function stop(): void {
    streaming = false;
    image.hidden = true;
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

    const frames = createFrameStream(fields);
    const intervalMs = 1000 / fields.settings.frameRate;
    let rendering = false;

    const renderNext = (): void => {
      if (rendering || currentGeneration !== generation) {
        return;
      }
      rendering = true;

      const next = frames.next().value;
      const bytes =
        next.t === "H" ? serializeHeaderFrame(next) : serializeDataFrame(next);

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
