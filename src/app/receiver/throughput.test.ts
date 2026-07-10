// @see US-064
import { describe, expect, it } from "vitest";
import { createThroughputEstimator } from "./throughput";

describe("createThroughputEstimator", () => {
  it("reports no rate yet on the very first observation", () => {
    let time = 1000;
    const estimator = createThroughputEstimator(() => time);

    const estimate = estimator.update(1, 100);

    expect(estimate.bytesPerSecond).toBeUndefined();
  });

  it("derives bytes/sec from frames gained over elapsed time", () => {
    let time = 0;
    const estimator = createThroughputEstimator(() => time);

    estimator.update(0, 100); // baseline
    time = 2000; // 2 seconds later
    const estimate = estimator.update(10, 100); // 10 frames * 100 bytes / 2s

    expect(estimate.bytesPerSecond).toBe(500);
  });

  it("reports no rate while no time has elapsed", () => {
    const estimator = createThroughputEstimator(() => 5000);

    estimator.update(0, 100);
    const estimate = estimator.update(5, 100);

    expect(estimate.bytesPerSecond).toBeUndefined();
  });

  it("reports no rate when no frames have been gained yet", () => {
    let time = 0;
    const estimator = createThroughputEstimator(() => time);

    estimator.update(3, 100);
    time = 1000;
    const estimate = estimator.update(3, 100);

    expect(estimate.bytesPerSecond).toBeUndefined();
  });

  it("scales with symbol size", () => {
    let time = 0;
    const estimator = createThroughputEstimator(() => time);

    estimator.update(0, 500);
    time = 1000;
    const estimate = estimator.update(4, 500);

    expect(estimate.bytesPerSecond).toBe(2000);
  });
});
