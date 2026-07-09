// Theoretical preflight estimate and "receiver may be done" hint timing (see
// PRD "Progress and ETA" — "Sender-side preflight estimates may be
// theoretical, based on selected settings" — and "Sender Transmission
// Behavior" — "About 20% after the estimated finish time, the sender must
// show an unobtrusive message that the receiver may be done"; VR-15). This
// is the sender's counterpart to the receiver's *observed*-decode-rate
// estimate (`receiver/progress.ts`, US-033) — no formula is normative here,
// since the estimate can only ever be theoretical before any frame has been
// read back. @see US-026

import { deriveChunkSize, type SenderSettingsParameters } from "./settings";

/** Text shown in the hint, unconditionally naming the receiver as the only
 * party that can confirm success (AC scenario "No false confirmation").
 * @see US-026 */
export const RECEIVER_MAY_BE_DONE_HINT_TEXT =
  "The receiver may be done by now — only the receiver can confirm a transfer completed successfully.";

/** How far past the theoretical estimate elapsed streaming time must reach
 * before the hint appears ("about 20% after the estimated finish time").
 * @see US-026 */
export const RECEIVER_MAY_BE_DONE_OVERRUN_FACTOR = 1.2;

/**
 * A theoretical preflight estimate, in seconds, of how long a stream is
 * likely to take before a receiver has enough symbols to reconstruct the
 * payload. Based only on the sender's selected settings, not any observed
 * decode rate: the number of source symbols implied by the derived chunk
 * size (US-057), plus the chosen `redundancyTarget` margin (repair symbols
 * beyond the source count), plus the interleaved header-frame repeats
 * implied by `headerRepeatInterval` (US-014), all paced at `frameRate`.
 * @see US-026
 */
export function estimateTransferSeconds(
  payloadByteSize: number,
  settings: SenderSettingsParameters,
): number {
  const chunkSize = deriveChunkSize(settings.densityLevel, settings.eccLevel);
  const sourceSymbols = Math.max(1, Math.ceil(payloadByteSize / chunkSize));
  const symbolsNeeded = Math.ceil(
    sourceSymbols * (1 + settings.redundancyTarget),
  );
  const headerFrames = Math.ceil(symbolsNeeded / settings.headerRepeatInterval);
  const totalFrames = symbolsNeeded + headerFrames;

  return totalFrames / settings.frameRate;
}

export interface ReceiverMayBeDoneTracker {
  /**
   * Checks the current time against the estimate and returns whether the
   * hint should now be visible. Once due, stays due even if checked again
   * later — the hint must not flicker off while streaming continues
   * (matches the `PostEtaHinted` sub-state of `Streaming` in
   * `supplementary-state-machines.adoc`).
   */
  update(): boolean;
}

/**
 * Creates a tracker whose clock starts now (construction time — i.e. when
 * streaming actually begins) and flags the hint due once
 * `estimateSeconds * RECEIVER_MAY_BE_DONE_OVERRUN_FACTOR` seconds have
 * elapsed. `now` defaults to `Date.now`; a caller may inject a deterministic
 * clock for testing. @see US-026
 */
export function createReceiverMayBeDoneTracker(
  estimateSeconds: number,
  now: () => number = () => Date.now(),
): ReceiverMayBeDoneTracker {
  const startedAt = now();
  const thresholdMs =
    estimateSeconds * RECEIVER_MAY_BE_DONE_OVERRUN_FACTOR * 1000;
  let due = false;

  return {
    update() {
      if (!due) {
        due = now() - startedAt >= thresholdMs;
      }
      return due;
    },
  };
}
