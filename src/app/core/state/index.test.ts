import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createAppState,
  generateTransferId,
  type OperationMode,
} from "./index";

// US-006: Select Sender or Receiver operation mode.
describe("createAppState", () => {
  it("has no mode selected and no active transfer initially", () => {
    const appState = createAppState();

    expect(appState.getState()).toEqual({ mode: null, transferActive: false });
  });

  it("lets the user choose a mode", () => {
    const appState = createAppState();

    const applied = appState.selectMode("sender");

    expect(applied).toBe(true);
    expect(appState.getState().mode).toBe("sender");
  });

  it("lets the user switch between modes reversibly before a transfer starts", () => {
    const appState = createAppState();

    appState.selectMode("sender");
    appState.selectMode("receiver");
    expect(appState.getState().mode).toBe("receiver");

    appState.selectMode("sender");
    expect(appState.getState().mode).toBe("sender");
  });

  it("notifies subscribers when the mode changes", () => {
    const appState = createAppState();
    const seenModes: Array<OperationMode | null> = [];
    appState.subscribe((state) => seenModes.push(state.mode));

    appState.selectMode("sender");
    appState.selectMode("receiver");

    expect(seenModes).toEqual(["sender", "receiver"]);
  });

  it("stops notifying a listener after it unsubscribes", () => {
    const appState = createAppState();
    const seenModes: Array<OperationMode | null> = [];
    const unsubscribe = appState.subscribe((state) =>
      seenModes.push(state.mode),
    );

    appState.selectMode("sender");
    unsubscribe();
    appState.selectMode("receiver");

    expect(seenModes).toEqual(["sender"]);
  });

  it("refuses to switch modes while a transfer is active", () => {
    const appState = createAppState();
    appState.selectMode("sender");
    appState.setTransferActive(true);

    const applied = appState.selectMode("receiver");

    expect(applied).toBe(false);
    expect(appState.getState().mode).toBe("sender");
  });

  it("allows switching again once the transfer ends", () => {
    const appState = createAppState();
    appState.selectMode("sender");
    appState.setTransferActive(true);
    appState.setTransferActive(false);

    const applied = appState.selectMode("receiver");

    expect(applied).toBe(true);
    expect(appState.getState().mode).toBe("receiver");
  });
});

// US-009: Clear state with a New Transfer action.
describe("createAppState reset", () => {
  it("clears the selected mode and transfer-active flag", () => {
    const appState = createAppState();
    appState.selectMode("sender");
    appState.setTransferActive(true);

    appState.reset();

    expect(appState.getState()).toEqual({ mode: null, transferActive: false });
  });

  it("clears state even while a transfer is active", () => {
    const appState = createAppState();
    appState.selectMode("receiver");
    appState.setTransferActive(true);

    appState.reset();

    expect(appState.getState().transferActive).toBe(false);
  });

  it("allows selecting a mode again after resetting", () => {
    const appState = createAppState();
    appState.selectMode("sender");
    appState.setTransferActive(true);

    appState.reset();
    const applied = appState.selectMode("receiver");

    expect(applied).toBe(true);
    expect(appState.getState().mode).toBe("receiver");
  });

  it("notifies subscribers when state is cleared", () => {
    const appState = createAppState();
    appState.selectMode("sender");
    const seenStates: Array<ReturnType<typeof appState.getState>> = [];
    appState.subscribe((state) => seenStates.push(state));

    appState.reset();

    expect(seenStates).toEqual([{ mode: null, transferActive: false }]);
  });

  it("does not notify subscribers when already in the ready-to-start state", () => {
    const appState = createAppState();
    const seenStates: Array<ReturnType<typeof appState.getState>> = [];
    appState.subscribe((state) => seenStates.push(state));

    appState.reset();

    expect(seenStates).toEqual([]);
  });
});

// US-008: Reset active transfer state on reload (VR-17 — active state is
// in memory only).
describe("createAppState persistence guard", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("never reads from or writes to persistent storage", () => {
    const localStorageSpy = {
      getItem: vi.fn(),
      setItem: vi.fn(),
      removeItem: vi.fn(),
      clear: vi.fn(),
    };
    const sessionStorageSpy = {
      getItem: vi.fn(),
      setItem: vi.fn(),
      removeItem: vi.fn(),
      clear: vi.fn(),
    };
    vi.stubGlobal("localStorage", localStorageSpy);
    vi.stubGlobal("sessionStorage", sessionStorageSpy);

    const appState = createAppState();
    appState.selectMode("sender");
    appState.setTransferActive(true);
    appState.selectMode("receiver");
    appState.setTransferActive(false);
    appState.selectMode("receiver");

    for (const spy of [localStorageSpy, sessionStorageSpy]) {
      expect(spy.getItem).not.toHaveBeenCalled();
      expect(spy.setItem).not.toHaveBeenCalled();
      expect(spy.removeItem).not.toHaveBeenCalled();
      expect(spy.clear).not.toHaveBeenCalled();
    }
  });
});

// US-044: Generate random high-entropy transfer IDs.
describe("generateTransferId", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns an unsigned 32-bit integer in [1, 4294967295]", () => {
    const id = generateTransferId();

    expect(Number.isInteger(id)).toBe(true);
    expect(id).toBeGreaterThanOrEqual(1);
    expect(id).toBeLessThanOrEqual(4294967295);
  });

  it("draws from crypto.getRandomValues, a cryptographically strong source", () => {
    const spy = vi.spyOn(crypto, "getRandomValues");

    generateTransferId();

    expect(spy).toHaveBeenCalled();
  });

  it("differs from the previous transfer's id on a restart", () => {
    const first = generateTransferId();

    const second = generateTransferId(first);

    expect(second).not.toBe(first);
  });

  it("rerolls a zero draw, since 0 is outside the valid range", () => {
    const draws = [0, 42];
    let call = 0;
    vi.spyOn(crypto, "getRandomValues").mockImplementation(((
      array: unknown,
    ) => {
      (array as Uint32Array)[0] = draws[call] ?? 0;
      call += 1;
      return array;
    }) as typeof crypto.getRandomValues);

    const id = generateTransferId();

    expect(id).toBe(42);
    expect(call).toBe(2);
  });

  it("rerolls when the draw collides with the previous transfer's id", () => {
    const draws = [7, 7, 9];
    let call = 0;
    vi.spyOn(crypto, "getRandomValues").mockImplementation(((
      array: unknown,
    ) => {
      (array as Uint32Array)[0] = draws[call] ?? 0;
      call += 1;
      return array;
    }) as typeof crypto.getRandomValues);

    const id = generateTransferId(7);

    expect(id).toBe(9);
    expect(call).toBe(3);
  });
});
