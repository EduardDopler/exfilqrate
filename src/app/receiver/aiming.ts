// Contextual aiming guidance (see PRD _Receiver Guidance_; VISION.md
// "Failure Detection and Recovery"). Pure logic: tracks whether a barcode
// is currently visible at all (regardless of whether it decodes to one of
// our compatible frames) and infers practical hints from a rolling window
// of recent scan attempts. @see US-034
//
// **Heuristic, not true image analysis (documented limit):** the PRD lists
// "move closer/farther, hold steady, reduce glare" as example hints, but
// nothing in this codebase's camera/decode pipeline can distinguish *why* a
// scan failed (distance, angle, motion blur, or glare all look identical
// from here — a boolean "was a barcode found in this frame" is all
// `qr-scanner` reports). This module infers a hint from the *consistency*
// of recent detection instead: zero recent detections suggests the camera
// is not even seeing a barcode-shaped region at all (framing/distance);
// some-but-inconsistent detections suggest instability (motion/steadiness)
// rather than a framing problem. This is a reasonable, testable reading of
// "when they can be inferred" (the AC's own qualifier), not a claim of
// detecting glare specifically.
export interface AimingGuidanceState {
  /** Whether the most recent scan attempt found a barcode at all (any
   * barcode, not necessarily a compatible frame). */
  readonly barcodeDetected: boolean;
  /** A practical hint, or `undefined` when recent detection is consistent
   * enough that no guidance is warranted. */
  readonly hint: string | undefined;
}

export type AimingGuidanceListener = (state: AimingGuidanceState) => void;

export interface AimingGuidance {
  getState(): AimingGuidanceState;
  subscribe(listener: AimingGuidanceListener): () => void;
  /** Records one scan attempt's outcome: whether `qr-scanner` found any
   * barcode in that frame. @see US-034 */
  recordScanAttempt(found: boolean): void;
}

const WINDOW_SIZE = 10;
const MIN_SAMPLES_BEFORE_HINTING = 5;
const NO_DETECTION_HINT =
  "No barcode detected. Move the camera closer or farther until the frames fill the view, and reduce glare.";
const INCONSISTENT_DETECTION_HINT =
  "Detection is inconsistent. Hold the camera steadier.";

/**
 * Creates an aiming guidance tracker: starts with no detection and no hint,
 * updating as scan attempts are recorded. @see US-034
 */
export function createAimingGuidance(): AimingGuidance {
  const window: boolean[] = [];
  let state: AimingGuidanceState = { barcodeDetected: false, hint: undefined };
  const listeners = new Set<AimingGuidanceListener>();

  const notify = (): void => {
    for (const listener of listeners) {
      listener(state);
    }
  };

  return {
    getState() {
      return state;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    recordScanAttempt(found) {
      window.push(found);
      if (window.length > WINDOW_SIZE) {
        window.shift();
      }

      let hint: string | undefined;
      if (window.length >= MIN_SAMPLES_BEFORE_HINTING) {
        const successRate = window.filter(Boolean).length / window.length;
        if (successRate === 0) {
          hint = NO_DETECTION_HINT;
        } else if (successRate < 0.5) {
          hint = INCONSISTENT_DETECTION_HINT;
        }
      }

      const next: AimingGuidanceState = { barcodeDetected: found, hint };
      if (
        next.barcodeDetected !== state.barcodeDetected ||
        next.hint !== state.hint
      ) {
        state = next;
        notify();
      }
    },
  };
}
