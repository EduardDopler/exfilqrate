// Receiver decoded goodput (see PRD "Progress and ETA", "Sender Payload
// Feedback"). Pure logic: derives a live bytes-per-second figure from the
// observed rate of successfully-decoded data frames, complementing the
// receiver's fraction-based ETA (`progress.ts`, US-033) and the calibration
// throughput estimate (US-046) with a moment-to-moment measured rate. @see
// US-064

export interface ThroughputEstimate {
  /** Bytes decoded per second, observed since the first recorded frame of
   * the current transfer. `undefined` until at least one frame has been
   * decoded and some time has elapsed to measure a rate from. */
  readonly bytesPerSecond: number | undefined;
}

export interface ThroughputEstimator {
  /**
   * Records the current cumulative decoded-frame count and symbol size,
   * and returns the current rate estimate. `totalFramesDecoded` is a
   * monotonically increasing count for one transfer (e.g.
   * `TransferCollection.getDecodedFrameCount()`); the rate is measured
   * from the first call's count/time to the latest. @see US-064
   */
  update(
    totalFramesDecoded: number,
    symbolSizeBytes: number,
  ): ThroughputEstimate;
}

/**
 * Creates a throughput estimator. `now` defaults to `Date.now`; a caller may
 * inject a deterministic clock for testing. @see US-064
 */
export function createThroughputEstimator(
  now: () => number = () => Date.now(),
): ThroughputEstimator {
  let startedAt: number | undefined;
  let startFrames = 0;

  return {
    update(totalFramesDecoded, symbolSizeBytes) {
      if (startedAt === undefined) {
        startedAt = now();
        startFrames = totalFramesDecoded;
      }

      const elapsedSeconds = (now() - startedAt) / 1000;
      const framesGained = totalFramesDecoded - startFrames;
      const bytesPerSecond =
        elapsedSeconds > 0 && framesGained > 0
          ? (framesGained * symbolSizeBytes) / elapsedSeconds
          : undefined;

      return { bytesPerSecond };
    },
  };
}
