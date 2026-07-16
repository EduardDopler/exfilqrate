// Sender-side calibration presentation (see arc42 05_building_block_view.adoc
// — Calibration). Plays the fixed, self-describing training sequence
// (`calibration/sweep.ts`) as a paced QR stream, re-arming the timer
// whenever the current configuration's frame rate changes. Logic lives in
// `../../calibration`; this module is presentation only, mirroring
// `broadcast-view.ts`'s established pacing pattern. @see US-045
//
// **Loops forever, like `broadcast-view.ts`'s real transfer stream.** There
// is no back-channel telling the sender when the receiver started watching
// (US-046 begins its own sweep independently, via its own Start button) —
// if the sequence played once and stopped, a receiver that started even a
// moment late (or one that starts, stops, and restarts a sweep) could miss
// configurations forever. Repeating the whole sequence indefinitely until
// `stop()` is called guarantees a receiver watching for at least one full
// lap sees every configuration, no matter when it joined.

import { encodeTrainingFrame } from "../../core/calibration/training-frame";
import { renderModuleMatrix, renderQrText } from "../../core/codec/qr";
import { buildTrainingSequence } from "../../calibration/sweep";
import {
  COUNTDOWN_SEQUENCE,
  COUNTDOWN_STEP_MS,
  computeCountdownModules,
  type CountdownDigit,
} from "../countdown";

export interface CalibrationPanel {
  readonly element: HTMLElement;
  start(): void;
  stop(): void;
  isRunning(): boolean;
}

/** JAB is never swept in v1 (US-045's BR-001) — shown as a static,
 * always-visible note, reusing `UnsupportedFormatError`'s wording (US-027)
 * for consistency across the two surfaces. */
const JAB_UNAVAILABLE_NOTE =
  "Barcode format: QR only for calibration. JAB is not supported yet; it will arrive in a later version.";

/**
 * Builds the sender's calibration panel: a Start/Stop control that walks
 * the fixed training sequence once started, looping it indefinitely (so a
 * receiver joining at any point still sees every configuration within one
 * lap) until `stop()` is called. @see US-045
 */
export function createCalibrationPanel(): CalibrationPanel {
  const element = document.createElement("section");
  element.className = "calibration-panel";
  element.setAttribute("aria-label", "Calibration");

  // A visible heading, not just the `aria-label` above, so Calibration
  // reads as a visually distinct activity at a glance (US-071), not only
  // to assistive technology.
  const heading = document.createElement("h2");
  heading.className = "calibration-panel__heading";
  heading.textContent = "Calibration";

  const jabNote = document.createElement("p");
  jabNote.className = "calibration-panel__jab-note";
  jabNote.textContent = JAB_UNAVAILABLE_NOTE;

  const button = document.createElement("button");
  button.type = "button";
  button.className = "calibration-panel__toggle";
  button.textContent = "Play calibration sequence";
  button.addEventListener("click", () => {
    if (running) {
      stop();
    } else {
      start();
    }
  });

  // Deliberately no `role="status"` here: the sender screen's own status
  // paragraph already claims that ARIA role, and a second live region with
  // the same role makes `getByRole("status")` ambiguous for every existing
  // sender e2e test (the same class of Playwright strict-mode gotcha noted
  // for `role="alert"` in `settings-panel.ts`). Plain text is enough; this
  // ticket's Gherkin does not require an announcement.
  const status = document.createElement("p");
  status.className = "calibration-panel__status";

  const image = document.createElement("img");
  image.className = "calibration-panel__frame";
  image.alt = "Calibration barcode";
  image.hidden = true;

  // "Get ready" countdown caption, matching the real broadcast's pre-roll
  // (`broadcast-view.ts`): the same 3-2-1 QR-styled bitmaps play in `image`
  // before the training sequence starts, so the receiver can aim and focus
  // first. `aria-live` announces each step to screen readers (the numeral
  // bitmaps carry no accessible text). Deliberately NOT `role="status"`,
  // for the same reason as `status` above.
  const countdown = document.createElement("p");
  countdown.className = "calibration-panel__countdown";
  countdown.setAttribute("aria-live", "polite");
  countdown.hidden = true;

  element.append(heading, jabNote, button, status, image, countdown);

  let running = false;
  let timerId: ReturnType<typeof setInterval> | undefined;
  let countdownTimerId: ReturnType<typeof setTimeout> | undefined;
  let generation = 0;

  function stop(): void {
    running = false;
    image.hidden = true;
    status.textContent = "";
    countdown.hidden = true;
    countdown.textContent = "";
    button.textContent = "Play calibration sequence";
    if (timerId !== undefined) {
      clearInterval(timerId);
      timerId = undefined;
    }
    if (countdownTimerId !== undefined) {
      clearTimeout(countdownTimerId);
      countdownTimerId = undefined;
    }
  }

  function start(): void {
    stop();
    generation += 1;
    const currentGeneration = generation;
    running = true;
    image.hidden = false;
    button.textContent = "Stop calibration sequence";

    // Play the 3-2-1 "get ready" pre-roll once before the first lap, then
    // begin the looping training sequence. `stop()` (including a restart,
    // which calls `stop()` first) cancels any pending countdown step.
    playCountdown(currentGeneration, 0, () => {
      beginSequence(currentGeneration);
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

  function beginSequence(currentGeneration: number): void {
    if (currentGeneration !== generation) {
      return;
    }
    const sequence = buildTrainingSequence();
    const configCount = new Set(sequence.map((frame) => frame.configIndex))
      .size;
    let index = 0;
    let lap = 1;
    let currentFrameRate: number | undefined;
    let rendering = false;

    const renderNext = (): void => {
      if (currentGeneration !== generation) {
        return;
      }
      if (rendering) {
        return;
      }
      if (index >= sequence.length) {
        // Loop forever (see the module doc comment): a fresh lap starts so
        // a receiver watching from any point onward still sees everything.
        index = 0;
        lap += 1;
      }
      const frame = sequence[index] as (typeof sequence)[number];
      index += 1;
      rendering = true;
      status.textContent =
        `Lap ${lap} — configuration ${frame.configIndex + 1}/${configCount}, frame ${frame.frameIndex + 1}/${frame.totalFrames}` +
        ` — density ${frame.densityLevel}, ECC ${frame.eccLevel}, ${frame.frameRate} fps`;

      renderQrText(encodeTrainingFrame(frame), {
        version: frame.densityLevel,
        errorCorrectionLevel: frame.eccLevel,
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
          // A configuration whose density/ECC cannot even hold this tiny
          // frame is vanishingly unlikely (calibration frames are far
          // smaller than any preset's header), but skip rather than halt if
          // it ever happens — same convention as `broadcast-view.ts`.
        })
        .finally(() => {
          rendering = false;
        });

      if (currentFrameRate !== frame.frameRate) {
        currentFrameRate = frame.frameRate;
        if (timerId !== undefined) {
          clearInterval(timerId);
        }
        timerId = setInterval(renderNext, 1000 / frame.frameRate);
      }
    };

    renderNext();
  }

  return {
    element,
    start,
    stop,
    isRunning: () => running,
  };
}

/** Memoized countdown bitmaps: the three digits never change, so each is
 * rasterized once and reused. Mirrors `broadcast-view.ts`. @see US-024 */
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
