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

  it("clamps fractions outside [0, 1]", () => {
    const estimator = createProgressEstimator(() => 0);

    expect(estimator.update(-0.5).fraction).toBe(0);
    expect(estimator.update(1.5).fraction).toBe(1);
  });
});
