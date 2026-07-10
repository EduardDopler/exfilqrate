// @see US-061
import { describe, expect, it, vi } from "vitest";
import { createBroadcastProgressTracker } from "./broadcast-progress";

describe("createBroadcastProgressTracker", () => {
  it("starts at an empty systematic pass", () => {
    const tracker = createBroadcastProgressTracker();

    expect(tracker.getState()).toEqual({
      phase: "systematic",
      fraction: 0,
      shown: 0,
      total: 1,
    });
  });

  it("fills proportionally as systematic-pass symbols are shown", () => {
    const tracker = createBroadcastProgressTracker();

    tracker.recordDataFrame(0, 4);
    expect(tracker.getState()).toEqual({
      phase: "systematic",
      fraction: 0.25,
      shown: 1,
      total: 4,
    });

    tracker.recordDataFrame(1, 4);
    expect(tracker.getState()).toMatchObject({ fraction: 0.5, shown: 2 });

    tracker.recordDataFrame(3, 4);
    expect(tracker.getState()).toEqual({
      phase: "systematic",
      fraction: 1,
      shown: 4,
      total: 4,
    });
  });

  it("switches to the repair phase once seq reaches k, with lap 1 at the start", () => {
    const tracker = createBroadcastProgressTracker();

    tracker.recordDataFrame(4, 4); // seq === k → first repair symbol.

    expect(tracker.getState()).toEqual({
      phase: "repair",
      total: 4,
      lap: 1,
      lapFraction: 0,
    });
  });

  it("advances the lap counter every k repair symbols, cycling lapFraction", () => {
    const tracker = createBroadcastProgressTracker();

    tracker.recordDataFrame(5, 4); // repairIndex 1 of lap 1
    expect(tracker.getState()).toMatchObject({ lap: 1, lapFraction: 0.25 });

    tracker.recordDataFrame(8, 4); // repairIndex 4 → lap 2, lapFraction 0
    expect(tracker.getState()).toEqual({
      phase: "repair",
      total: 4,
      lap: 2,
      lapFraction: 0,
    });

    tracker.recordDataFrame(10, 4); // repairIndex 6 → lap 2, lapFraction 0.5
    expect(tracker.getState()).toMatchObject({ lap: 2, lapFraction: 0.5 });
  });

  it("never appears stuck at full — the repair phase keeps advancing", () => {
    const tracker = createBroadcastProgressTracker();
    const seen = new Set<string>();

    for (let seq = 4; seq < 12; seq++) {
      tracker.recordDataFrame(seq, 4);
      const state = tracker.getState();
      seen.add(JSON.stringify(state));
    }

    // Every recorded repair frame produced a genuinely distinct snapshot —
    // nothing repeats the exact same (lap, lapFraction) pair, so the
    // indicator never freezes on one static value.
    expect(seen.size).toBe(8);
  });

  it("resets to an empty systematic pass on stop/restart", () => {
    const tracker = createBroadcastProgressTracker();
    tracker.recordDataFrame(9, 4);
    expect(tracker.getState().phase).toBe("repair");

    tracker.reset();

    expect(tracker.getState()).toEqual({
      phase: "systematic",
      fraction: 0,
      shown: 0,
      total: 1,
    });
  });

  it("notifies subscribers on every recorded frame and on reset", () => {
    const tracker = createBroadcastProgressTracker();
    const listener = vi.fn();
    tracker.subscribe(listener);

    tracker.recordDataFrame(0, 4);
    tracker.reset();

    expect(listener).toHaveBeenCalledTimes(2);
  });
});
