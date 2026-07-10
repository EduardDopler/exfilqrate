// Visual sender broadcast progress (see PRD "Sender Payload Feedback",
// "Progress and ETA"; SI-1's systematic/repair stream structure). Tracks a
// mostly-visual gauge honestly reflecting the fountain stream's own
// structure (US-058): `seq` in `[0, k)` is the systematic pass, where each
// source symbol is shown exactly once; `seq >= k` is the endless repair
// phase, which has no defined end and so cannot fill a "done" gauge —
// instead it reports an ongoing, looping "lap" so the indicator never
// looks stuck. This is deliberately sender-side only: the receiver's own
// completion depends on decode luck, not on how many repair symbols the
// sender happens to have shown (US-026's "receiver may be done" hint is
// the receiver-facing counterpart). @see US-061

/** How many repair symbols make up one "lap" of the looping repair
 * indicator. Not spec-mandated (a fountain stream's repair phase has no
 * natural period) — chosen and documented here: reusing `k` (the same
 * source-symbol count as the systematic pass) keeps one lap's duration
 * roughly comparable to the systematic pass itself, so the loop neither
 * flickers by too fast nor drags on for a very long, unobservable time.
 * @see US-061
 */
export type BroadcastProgressSnapshot =
  | {
      readonly phase: "systematic";
      /** Fraction of the systematic pass shown so far, 0..1. */
      readonly fraction: number;
      readonly shown: number;
      readonly total: number;
    }
  | {
      readonly phase: "repair";
      readonly total: number;
      /** 1-based repair lap counter — increments every `total` repair
       * symbols shown, so it visibly advances even though the phase
       * itself never completes. */
      readonly lap: number;
      /** Fraction of progress within the current lap, 0..1, cycling back
       * to 0 at the start of the next lap. Drives the looping animation. */
      readonly lapFraction: number;
    };

const EMPTY_SYSTEMATIC: BroadcastProgressSnapshot = {
  phase: "systematic",
  fraction: 0,
  shown: 0,
  total: 1,
};

export type BroadcastProgressListener = (
  state: BroadcastProgressSnapshot,
) => void;

export interface BroadcastProgressTracker {
  getState(): BroadcastProgressSnapshot;
  subscribe(listener: BroadcastProgressListener): () => void;
  /**
   * Records that a data frame carrying source-symbol sequence `seq`
   * (0-based, matching `DataFrame.seq`) was just rendered, for a transfer
   * whose systematic pass has `totalSourceSymbols` (`k`) symbols. @see
   * US-061
   */
  recordDataFrame(seq: number, totalSourceSymbols: number): void;
  /** Resets to an empty systematic pass — the state a fresh or just-stopped
   * transfer starts from (US-061's "reset on stop and restart" scenario). */
  reset(): void;
}

/**
 * Creates a broadcast progress tracker, starting at an empty systematic
 * pass. @see US-061
 */
export function createBroadcastProgressTracker(): BroadcastProgressTracker {
  let state: BroadcastProgressSnapshot = EMPTY_SYSTEMATIC;
  const listeners = new Set<BroadcastProgressListener>();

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
    recordDataFrame(seq, totalSourceSymbols) {
      const total = Math.max(1, totalSourceSymbols);
      if (seq < total) {
        state = {
          phase: "systematic",
          fraction: Math.min(1, (seq + 1) / total),
          shown: Math.min(total, seq + 1),
          total,
        };
        notify();
        return;
      }

      const repairIndex = seq - total;
      state = {
        phase: "repair",
        total,
        lap: Math.floor(repairIndex / total) + 1,
        lapFraction: (repairIndex % total) / total,
      };
      notify();
    },
    reset() {
      state = EMPTY_SYSTEMATIC;
      notify();
    },
  };
}
