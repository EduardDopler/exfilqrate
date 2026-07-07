import { describe, expect, it } from "vitest";
import { createAppState, type OperationMode } from "./index";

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
