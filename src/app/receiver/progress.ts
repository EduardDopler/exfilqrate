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

export interface ProgressEstimator {
  /**
   * Records a new `fraction` observation and returns the current estimate.
   * The remaining-time estimate is derived from the *observed* rate of
   * change between the first and latest observation, unless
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
  let startedAt: number | undefined;
  let startFraction = 0;

  return {
    update(fraction, calibratedRatePerSecond) {
      const clampedFraction = Math.min(1, Math.max(0, fraction));

      if (startedAt === undefined) {
        startedAt = now();
        startFraction = clampedFraction;
      }

      if (clampedFraction >= 1) {
        return {
          fraction: clampedFraction,
          etaSeconds: 0,
          warnLongEstimate: false,
        };
      }

      const ratePerSecond =
        calibratedRatePerSecond ??
        observedRatePerSecond(
          now() - startedAt,
          clampedFraction - startFraction,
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
