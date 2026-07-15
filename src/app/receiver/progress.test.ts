import { describe, expect, it } from "vitest";
import { createProgressEstimator } from "./progress";

// US-033: Show progress and estimated remaining time.
function fakeClock(startAt = 0): { now(): number; advance(ms: number): void } {
  let time = startAt;
  return {
    now: () => time,
    advance: (ms) => {
      time += ms;
    },
  };
}

describe("createProgressEstimator", () => {
  it("reports the fraction with no ETA on the very first observation", () => {
    const clock = fakeClock();
    const estimator = createProgressEstimator(clock.now);

    const estimate = estimator.update(0.1);

    expect(estimate.fraction).toBe(0.1);
    expect(estimate.etaSeconds).toBeUndefined();
    expect(estimate.warnLongEstimate).toBe(false);
  });

  it("derives an ETA from the observed rate of change over time", () => {
    const clock = fakeClock();
    const estimator = createProgressEstimator(clock.now);
    estimator.update(0.1); // establishes the starting point

    clock.advance(10_000); // 10 seconds later, progress reached 30%
    const estimate = estimator.update(0.3);

    // Rate: 0.2 fraction / 10s = 0.02 fraction/s. Remaining 0.7 / 0.02 = 35s.
    expect(estimate.etaSeconds).toBeCloseTo(35, 5);
    expect(estimate.warnLongEstimate).toBe(false);
  });

  it("warns when the estimate exceeds one minute", () => {
    const clock = fakeClock();
    const estimator = createProgressEstimator(clock.now);
    estimator.update(0.01);

    clock.advance(10_000); // 10 seconds to gain 1% -> a very slow rate
    const estimate = estimator.update(0.02);

    expect(estimate.etaSeconds).toBeGreaterThan(60);
    expect(estimate.warnLongEstimate).toBe(true);
  });

  it("reports zero ETA and no warning once complete", () => {
    const clock = fakeClock();
    const estimator = createProgressEstimator(clock.now);
    estimator.update(0.5);

    clock.advance(1000);
    const estimate = estimator.update(1);

    expect(estimate.fraction).toBe(1);
    expect(estimate.etaSeconds).toBe(0);
    expect(estimate.warnLongEstimate).toBe(false);
  });

  it("uses a calibrated rate instead of the observed one when provided", () => {
    const clock = fakeClock();
    const estimator = createProgressEstimator(clock.now);
    estimator.update(0.1); // no observed rate yet

    // A calibrated rate of 0.1 fraction/s: remaining 0.9 / 0.1 = 9s.
    const estimate = estimator.update(0.1, 0.1);

    expect(estimate.etaSeconds).toBeCloseTo(9, 5);
  });

  it("ignores a long idle period before progress begins", () => {
    const clock = fakeClock();
    const estimator = createProgressEstimator(clock.now);

    // The panel renders and reports 0% while the camera is still being aimed.
    estimator.update(0);
    clock.advance(120_000); // two minutes of aiming, no frames yet
    estimator.update(0);

    // Frames now flow steadily at 0.1 fraction/s.
    clock.advance(1000);
    estimator.update(0.1);
    clock.advance(1000);
    const estimate = estimator.update(0.2);

    // The ETA reflects the recent 0.1/s rate (remaining 0.8 -> ~8s), not the
    // two-minute idle period that would otherwise inflate it to minutes.
    expect(estimate.etaSeconds).toBeCloseTo(8, 5);
    expect(estimate.warnLongEstimate).toBe(false);
  });

  it("tracks the current rate over a recent window rather than the session average", () => {
    const clock = fakeClock();
    const estimator = createProgressEstimator(clock.now);

    // A slow start: 0.1 over the first 10 seconds (0.01/s).
    estimator.update(0);
    clock.advance(10_000);
    estimator.update(0.1);

    // Then a much faster steady stretch of 0.1/s.
    for (let i = 0; i < 4; i++) {
      clock.advance(1000);
      estimator.update(0.1 + (i + 1) * 0.1);
    }

    // Latest fraction 0.5 at a recent 0.1/s rate -> remaining 0.5 -> ~5s,
    // not the ~14s a session-wide average would still be reporting.
    const estimate = estimator.update(0.5);
    expect(estimate.etaSeconds).toBeCloseTo(5, 0);
  });

  it("discards a previous transfer's samples when the fraction drops", () => {
    const clock = fakeClock();
    const estimator = createProgressEstimator(clock.now);

    // A slow first transfer.
    estimator.update(0);
    clock.advance(10_000);
    estimator.update(0.5);

    // A new transfer resets progress to 0, then reads quickly at 0.2/s.
    clock.advance(1000);
    estimator.update(0);
    clock.advance(1000);
    const estimate = estimator.update(0.2);

    // Remaining 0.8 at the new 0.2/s rate -> ~4s, uncontaminated by the
    // slow first transfer.
    expect(estimate.etaSeconds).toBeCloseTo(4, 5);
  });

  it("clamps fractions outside [0, 1]", () => {
    const estimator = createProgressEstimator(() => 0);

    expect(estimator.update(-0.5).fraction).toBe(0);
    expect(estimator.update(1.5).fraction).toBe(1);
  });
});
