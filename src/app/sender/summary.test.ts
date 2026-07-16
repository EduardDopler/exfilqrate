// @see US-060
import { describe, expect, it, vi } from "vitest";
import { createTextPayload, type FilePayload } from "./payload";
import { deriveChunkSize, type SenderSettingsParameters } from "./settings";
import { estimateTransferSeconds } from "./estimate";
import { hashPayload } from "../core/io";
import {
  computePayloadSummary,
  createLiveSummary,
  type Scheduler,
} from "./summary";

const settings: SenderSettingsParameters = {
  barcodeFormat: "QR",
  frameRate: 5,
  eccLevel: "Q",
  densityLevel: 10,
  headerRepeatInterval: 3,
  redundancyTarget: 0.25,
};

function buildFilePayload(byteSize: number): FilePayload {
  return {
    type: "file",
    bytes: new Uint8Array(byteSize),
    byteSize,
    fileName: "notes.txt",
    mimeType: "text/plain",
  };
}

describe("computePayloadSummary", () => {
  it("summarizes a text payload: characters, bytes, source symbols, duration", () => {
    const payload = createTextPayload("café ☕ second line");

    const summary = computePayloadSummary(payload, settings);

    const chunkSize = deriveChunkSize(settings.densityLevel, settings.eccLevel);
    expect(summary).toEqual({
      kind: "text",
      byteSize: payload.byteSize,
      characterCount: payload.characterCount,
      estimatedSourceSymbols: Math.ceil(payload.byteSize / chunkSize),
      estimatedDurationSeconds: estimateTransferSeconds(
        payload.byteSize,
        settings,
      ),
    });
  });

  it("summarizes a file payload: name, bytes, MIME, source symbols, duration", () => {
    const chunkSize = deriveChunkSize(settings.densityLevel, settings.eccLevel);
    const payload = buildFilePayload(chunkSize * 3);

    const summary = computePayloadSummary(payload, settings);

    expect(summary).toEqual({
      kind: "file",
      byteSize: payload.byteSize,
      fileName: "notes.txt",
      mimeType: "text/plain",
      estimatedSourceSymbols: 3,
      estimatedDurationSeconds: estimateTransferSeconds(
        payload.byteSize,
        settings,
      ),
    });
  });

  it("never estimates fewer than one source symbol, even for a tiny payload", () => {
    const summary = computePayloadSummary(buildFilePayload(1), settings);

    expect(summary.estimatedSourceSymbols).toBe(1);
  });
});

/** A fake scheduler that only ever runs the most recently scheduled
 * callback -- captures every schedule/cancel call so a test can assert the
 * debounce behavior without waiting on real time. */
function createFakeScheduler(): {
  scheduler: Scheduler;
  runPending(): void;
  scheduleCount: number;
  cancelCount: number;
} {
  let pending: (() => void) | undefined;
  const state = { scheduleCount: 0, cancelCount: 0 };
  const scheduler: Scheduler = (run) => {
    state.scheduleCount++;
    pending = run;
    return () => {
      state.cancelCount++;
      if (pending === run) {
        pending = undefined;
      }
    };
  };
  return {
    scheduler,
    runPending() {
      pending?.();
      pending = undefined;
    },
    get scheduleCount() {
      return state.scheduleCount;
    },
    get cancelCount() {
      return state.cancelCount;
    },
  };
}

describe("createLiveSummary", () => {
  it("starts empty", () => {
    const fake = createFakeScheduler();
    const liveSummary = createLiveSummary(() => settings, {
      scheduler: fake.scheduler,
    });

    expect(liveSummary.getState()).toEqual({ status: "empty" });
  });

  it("shows the summary immediately, with the hash computing, before the debounce fires", () => {
    const fake = createFakeScheduler();
    const liveSummary = createLiveSummary(() => settings, {
      scheduler: fake.scheduler,
    });

    liveSummary.update(createTextPayload("hello"));

    const state = liveSummary.getState();
    expect(state.status).toBe("ready");
    if (state.status !== "ready") throw new Error("expected ready");
    expect(state.hashStatus).toEqual({ state: "computing" });
    expect(state.summary.byteSize).toBe(5);
  });

  it("settles to the final hash once the debounce fires", async () => {
    const fake = createFakeScheduler();
    const liveSummary = createLiveSummary(() => settings, {
      scheduler: fake.scheduler,
    });

    liveSummary.update(createTextPayload("hello"));
    fake.runPending();
    // The digest itself is genuinely async (WebCrypto).
    await waitUntilSettled(() => {
      const current = liveSummary.getState();
      return current.status === "ready" && current.hashStatus.state === "ready";
    });

    const state = liveSummary.getState();
    expect(state.status).toBe("ready");
    if (state.status !== "ready") throw new Error("expected ready");
    expect(state.hashStatus.state).toBe("ready");
  });

  it("does not recompute the hash on every rapid update — only the last scheduled digest ever fires", async () => {
    const fake = createFakeScheduler();
    const liveSummary = createLiveSummary(() => settings, {
      scheduler: fake.scheduler,
    });

    liveSummary.update(createTextPayload("h"));
    liveSummary.update(createTextPayload("he"));
    liveSummary.update(createTextPayload("hel"));
    liveSummary.update(createTextPayload("hell"));
    liveSummary.update(createTextPayload("hello"));

    // Every update cancels the previous pending schedule before scheduling
    // its own.
    expect(fake.scheduleCount).toBe(5);
    expect(fake.cancelCount).toBe(4);

    fake.runPending();
    await waitUntilSettled(() => {
      const current = liveSummary.getState();
      return current.status === "ready" && current.hashStatus.state === "ready";
    });

    const state = liveSummary.getState();
    expect(state.status).toBe("ready");
    if (state.status !== "ready") throw new Error("expected ready");
    expect(state.hashStatus.state).toBe("ready");
    expect(state.summary.byteSize).toBe(5); // "hello"
  });

  it("clears to empty rather than showing a stale summary", () => {
    const fake = createFakeScheduler();
    const liveSummary = createLiveSummary(() => settings, {
      scheduler: fake.scheduler,
    });

    liveSummary.update(createTextPayload("hello"));
    liveSummary.update(undefined);

    expect(liveSummary.getState()).toEqual({ status: "empty" });
    // Clearing also cancels any still-pending digest for the old payload.
    expect(fake.cancelCount).toBe(1);
  });

  it("notifies subscribers on every state change", () => {
    const fake = createFakeScheduler();
    const liveSummary = createLiveSummary(() => settings, {
      scheduler: fake.scheduler,
    });
    const listener = vi.fn();
    liveSummary.subscribe(listener);

    liveSummary.update(createTextPayload("hi"));

    expect(listener).toHaveBeenCalledWith(liveSummary.getState());
  });

  it("re-updating the exact same payload (e.g. a settings change) refreshes the summary without touching an already-settled hash", async () => {
    const fake = createFakeScheduler();
    let currentSettings = settings;
    const liveSummary = createLiveSummary(() => currentSettings, {
      scheduler: fake.scheduler,
    });

    const payload = createTextPayload("hello");
    liveSummary.update(payload);
    fake.runPending();
    await waitUntilSettled(() => {
      const current = liveSummary.getState();
      return current.status === "ready" && current.hashStatus.state === "ready";
    });
    const settledState = liveSummary.getState();
    if (settledState.status !== "ready") throw new Error("expected ready");
    const settledHash = settledState.hashStatus;

    // Simulate a preset switch: the settings change, but the same payload
    // object is re-summarized (as `screen.ts` does).
    currentSettings = { ...settings, densityLevel: settings.densityLevel + 5 };
    liveSummary.update(payload);

    const state = liveSummary.getState();
    expect(state.status).toBe("ready");
    if (state.status !== "ready") throw new Error("expected ready");
    // The hash is untouched -- no new schedule/cancel was issued.
    expect(state.hashStatus).toEqual(settledHash);
    expect(fake.scheduleCount).toBe(1);
    expect(fake.cancelCount).toBe(0);
    // But the settings-derived summary field was refreshed against the new
    // settings, not left stale from before the change.
    expect(state.summary).toEqual(
      computePayloadSummary(payload, currentSettings),
    );
  });

  it("re-updating a still-computing hash for the same payload leaves the pending digest running instead of restarting it", () => {
    const fake = createFakeScheduler();
    let currentSettings = settings;
    const liveSummary = createLiveSummary(() => currentSettings, {
      scheduler: fake.scheduler,
    });

    const payload = createTextPayload("hello");
    liveSummary.update(payload);
    expect(fake.scheduleCount).toBe(1);

    currentSettings = { ...settings, densityLevel: settings.densityLevel + 5 };
    liveSummary.update(payload);

    // Still only the original schedule -- the in-flight digest was left
    // alone rather than cancelled and restarted.
    expect(fake.scheduleCount).toBe(1);
    expect(fake.cancelCount).toBe(0);
    const state = liveSummary.getState();
    expect(state.status).toBe("ready");
    if (state.status !== "ready") throw new Error("expected ready");
    expect(state.hashStatus).toEqual({ state: "computing" });
  });

  it("a genuinely new payload still (re)starts the hash even if a previous update is pending", () => {
    const fake = createFakeScheduler();
    const liveSummary = createLiveSummary(() => settings, {
      scheduler: fake.scheduler,
    });

    liveSummary.update(createTextPayload("hello"));
    expect(fake.scheduleCount).toBe(1);

    liveSummary.update(createTextPayload("goodbye"));

    expect(fake.scheduleCount).toBe(2);
    expect(fake.cancelCount).toBe(1);
    const state = liveSummary.getState();
    expect(state.status).toBe("ready");
    if (state.status !== "ready") throw new Error("expected ready");
    expect(state.hashStatus).toEqual({ state: "computing" });
  });
});

// @see US-021, US-025, US-044
describe("beginTransfer", () => {
  it("throws when there is no payload to begin a transfer for", () => {
    const fake = createFakeScheduler();
    const liveSummary = createLiveSummary(() => settings, {
      scheduler: fake.scheduler,
    });

    expect(() => liveSummary.beginTransfer()).toThrow();
  });

  it("draws a fresh transfer ID and starts a computing hash status", () => {
    const fake = createFakeScheduler();
    const liveSummary = createLiveSummary(() => settings, {
      scheduler: fake.scheduler,
    });
    liveSummary.update(createTextPayload("hello"));

    const transferId = liveSummary.beginTransfer();

    expect(Number.isInteger(transferId)).toBe(true);
    expect(transferId).toBeGreaterThanOrEqual(1);
    expect(transferId).toBeLessThanOrEqual(4294967295);

    const state = liveSummary.getState();
    expect(state.status).toBe("ready");
    if (state.status !== "ready") throw new Error("expected ready");
    expect(state.transfer).toEqual({
      id: transferId,
      hashStatus: { state: "computing" },
    });
  });

  it("resolves the transfer's hash to the payload's SHA-256 digest, independently of the live preview's debounce", async () => {
    const fake = createFakeScheduler();
    const liveSummary = createLiveSummary(() => settings, {
      scheduler: fake.scheduler,
    });
    const payload = createTextPayload("hello");
    const expectedHash = await hashPayload(payload.bytes);
    liveSummary.update(payload);

    // The live preview's own debounced digest never fires in this test
    // (`fake.runPending()` is not called) — the transfer's hash must still
    // resolve on its own.
    liveSummary.beginTransfer();

    await waitUntilSettled(() => {
      const state = liveSummary.getState();
      return (
        state.status === "ready" && state.transfer?.hashStatus.state === "ready"
      );
    });

    const state = liveSummary.getState();
    expect(state.status).toBe("ready");
    if (state.status !== "ready") throw new Error("expected ready");
    expect(state.transfer?.hashStatus).toEqual({
      state: "ready",
      hash: expectedHash,
    });
  });

  it("draws a different transfer ID for each call", () => {
    const fake = createFakeScheduler();
    const liveSummary = createLiveSummary(() => settings, {
      scheduler: fake.scheduler,
    });
    liveSummary.update(createTextPayload("hello"));

    const first = liveSummary.beginTransfer();
    const second = liveSummary.beginTransfer();

    // Astronomically unlikely to collide by chance; a real collision would
    // indicate the ID generator (US-044) is not actually being invoked
    // fresh.
    expect(first).not.toBe(second);
  });

  it("guarantees a different transfer ID from a given previous one on restart", () => {
    // US-025: aborting and restarting must issue a genuinely distinct ID,
    // not just a statistically-likely-different one.
    const fake = createFakeScheduler();
    const liveSummary = createLiveSummary(() => settings, {
      scheduler: fake.scheduler,
    });
    liveSummary.update(createTextPayload("hello"));
    const first = liveSummary.beginTransfer();

    const second = liveSummary.beginTransfer(first);

    expect(second).not.toBe(first);
  });

  it("clears the transfer once the payload is updated again", () => {
    const fake = createFakeScheduler();
    const liveSummary = createLiveSummary(() => settings, {
      scheduler: fake.scheduler,
    });
    liveSummary.update(createTextPayload("first payload"));
    liveSummary.beginTransfer();

    liveSummary.update(createTextPayload("a different, longer payload"));

    const state = liveSummary.getState();
    expect(state.status).toBe("ready");
    if (state.status !== "ready") throw new Error("expected ready");
    expect(state.transfer).toBeUndefined();
  });
});

/** Polls `predicate` until it returns true, yielding to the microtask/timer
 * queue between attempts, so a genuinely async digest (WebCrypto) has a
 * reliable chance to resolve instead of racing a single fixed tick. Throws
 * if `predicate` never becomes true within a generous guard, so a real
 * regression still fails fast instead of hanging. */
async function waitUntilSettled(predicate: () => boolean): Promise<void> {
  for (let i = 0; i < 1000; i++) {
    if (predicate()) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  throw new Error("waitUntilSettled: predicate never became true");
}
