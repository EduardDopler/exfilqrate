// State Coordinator (see arc42 05_building_block_view.adoc).
// Implemented starting with US-006 (Operation mode selection) and
// US-008 (Reset active transfer state on reload).

/** The two operation modes a user can choose between. @see US-006 */
export type OperationMode = "sender" | "receiver";

/** Immutable snapshot of the app's shared state. */
export interface AppStateSnapshot {
  readonly mode: OperationMode | null;
  readonly transferActive: boolean;
}

export type AppStateListener = (state: AppStateSnapshot) => void;

export interface AppState {
  /** Returns the current, immutable state snapshot. */
  getState(): AppStateSnapshot;
  /** Registers a listener called after every state change. Returns an unsubscribe function. */
  subscribe(listener: AppStateListener): () => void;
  /**
   * Selects the operation mode. Refused while a transfer is active, per
   * US-006's "mode is committed during a transfer" rule.
   * @returns whether the selection was applied.
   */
  selectMode(mode: OperationMode): boolean;
  /** Marks whether a transfer is currently active, gating mode switches. */
  setTransferActive(active: boolean): void;
  /**
   * Clears the current payload and transfer state, returning to a fresh,
   * ready-to-start state. Unlike `selectMode`, this is not gated by
   * `transferActive`: choosing New Transfer instead of restarting clears
   * state outright, even mid-transfer. @see US-009
   */
  reset(): void;
}

/** Creates a fresh, in-memory app state coordinator. @see US-006 */
export function createAppState(): AppState {
  let state: AppStateSnapshot = { mode: null, transferActive: false };
  const listeners = new Set<AppStateListener>();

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
    selectMode(mode) {
      if (state.transferActive) {
        return false;
      }
      state = { ...state, mode };
      notify();
      return true;
    },
    setTransferActive(active) {
      if (state.transferActive === active) {
        return;
      }
      state = { ...state, transferActive: active };
      notify();
    },
    reset() {
      if (state.mode === null && !state.transferActive) {
        return;
      }
      state = { mode: null, transferActive: false };
      notify();
    },
  };
}
