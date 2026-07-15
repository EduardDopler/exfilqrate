// Progress and ETA estimation (see SI-5 in system-use-cases.adoc — "receiver
// ETA uses observed decode rate"; SYS-SI5-004 "warn if the estimate exceeds
// one minute"). Pure logic: derives a percentage-complete and an estimated
// remaining time from a series of `fraction` observations over time, and
// flags when that estimate should be shown as a warning. @see US-033

/** A point-in-time progress estimate. */
export interface ProgressEstimate {
  /** Fraction of the payload recoverable so far, in `[0, 1]`. */
  readonly fraction: number;
  /** Estimated remaining time in seconds, or `undefined` until enough
   * samples exist to estimate a rate (the very first observation, or no
   * progress has been made yet). */
  readonly etaSeconds: number | undefined;
  /** `true` once the estimate exceeds one minute (SYS-SI5-004). */
  readonly warnLongEstimate: boolean;
}

const LONG_ESTIMATE_THRESHOLD_SECONDS = 60;

/**
 * Only progress observed within this many milliseconds of the latest
 * observation feeds the remaining-time estimate. Anchoring the rate to a
 * recent window — rather than to the very first observation — keeps a long
 * warm-up (the panel renders and calls `update(0)` while the camera is still
 * being aimed, long before the first frame arrives) or a mid-transfer stall
 * from permanently depressing the rate and inflating the ETA. @see US-033
 */
const RATE_WINDOW_MS = 5000;

interface Observation {
  readonly at: number;
  readonly fraction: number;
}

export interface ProgressEstimator {
  /**
   * Records a new `fraction` observation and returns the current estimate.
   * The remaining-time estimate is derived from the *observed* rate of
   * change over a recent sliding window (see `RATE_WINDOW_MS`), unless
   * `calibratedRatePerSecond` (fraction of the payload per second) is
   * given, in which case that rate is used instead — the calibration
   * result (EPIC-08), once available, is expected to be more reliable than
   * a rate observed over only the current transfer so far. @see US-033
   */
  update(fraction: number, calibratedRatePerSecond?: number): ProgressEstimate;
}

/**
 * Creates a progress estimator. `now` defaults to `Date.now`; a caller may
 * inject a deterministic clock for testing. @see US-033
 */
export function createProgressEstimator(
  now: () => number = () => Date.now(),
): ProgressEstimator {
  // Recent observations, oldest first. Pruned to a sliding window on each
  // update so the rate reflects current throughput, not the whole session.
  const samples: Observation[] = [];

  return {
    update(fraction, calibratedRatePerSecond) {
      const clampedFraction = Math.min(1, Math.max(0, fraction));
      const at = now();

      // A drop in fraction means a fresh transfer (or a conflict switch, or
      // a reset) reused this estimator — discard the previous transfer's
      // samples so its rate never bleeds into the new one.
      const previous = samples[samples.length - 1];
      if (previous && clampedFraction < previous.fraction) {
        samples.length = 0;
      }
      samples.push({ at, fraction: clampedFraction });

      // Drop observations that fell out of the window, but always keep the
      // two most recent so a rate can still be computed when observations
      // arrive sparsely.
      const windowStart = at - RATE_WINDOW_MS;
      while (samples.length > 2 && samples[0]!.at < windowStart) {
        samples.shift();
      }

      if (clampedFraction >= 1) {
        return {
          fraction: clampedFraction,
          etaSeconds: 0,
          warnLongEstimate: false,
        };
      }

      const oldest = samples[0]!;
      const ratePerSecond =
        calibratedRatePerSecond ??
        observedRatePerSecond(
          at - oldest.at,
          clampedFraction - oldest.fraction,
        );

      let etaSeconds: number | undefined;
      if (ratePerSecond !== undefined && ratePerSecond > 0) {
        etaSeconds = (1 - clampedFraction) / ratePerSecond;
      }

      return {
        fraction: clampedFraction,
        etaSeconds,
        warnLongEstimate:
          etaSeconds !== undefined &&
          etaSeconds > LONG_ESTIMATE_THRESHOLD_SECONDS,
      };
    },
  };
}

function observedRatePerSecond(
  elapsedMs: number,
  fractionGained: number,
): number | undefined {
  const elapsedSeconds = elapsedMs / 1000;
  if (elapsedSeconds <= 0 || fractionGained <= 0) {
    return undefined;
  }
  return fractionGained / elapsedSeconds;
}
