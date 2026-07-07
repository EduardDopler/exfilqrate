import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createUpdateCoordinator,
  registerServiceWorker,
  shouldOfferUpdate,
} from "./index";

// US-007: Offline-capable PWA caching.
describe("registerServiceWorker", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("registers /sw.js when the browser supports service workers", async () => {
    const register = vi.fn().mockResolvedValue({
      waiting: null,
      installing: null,
      addEventListener: vi.fn(),
    });
    vi.stubGlobal("navigator", {
      serviceWorker: { register, addEventListener: vi.fn(), controller: null },
    });

    await registerServiceWorker();

    expect(register).toHaveBeenCalledWith("/sw.js");
  });

  it("does nothing when the browser has no service worker support", async () => {
    vi.stubGlobal("navigator", {});

    await expect(registerServiceWorker()).resolves.toBeUndefined();
  });
});

// US-010: Offer a non-blocking PWA update.
//
// ServiceWorkerRegistration/ServiceWorker/ServiceWorkerContainer are faked
// with real EventTarget instances (a Node global) so updatefound /
// statechange / controllerchange can be dispatched for real.
function createFakeWorker(state: string) {
  const worker = Object.assign(new EventTarget(), {
    state,
    postMessage: vi.fn(),
  });
  return worker as unknown as ServiceWorker & {
    state: string;
    postMessage: ReturnType<typeof vi.fn>;
  };
}

function createFakeRegistration() {
  const registration = Object.assign(new EventTarget(), {
    waiting: null as ServiceWorker | null,
    installing: null as ServiceWorker | null,
  });
  return registration as unknown as ServiceWorkerRegistration & {
    waiting: ServiceWorker | null;
    installing: ServiceWorker | null;
  };
}

function createFakeContainer(
  registration: ServiceWorkerRegistration,
  controller: ServiceWorker | null = null,
) {
  const container = Object.assign(new EventTarget(), {
    controller,
    register: vi.fn().mockResolvedValue(registration),
  });
  return container as unknown as ServiceWorkerContainer & {
    controller: ServiceWorker | null;
    register: ReturnType<typeof vi.fn>;
  };
}

describe("registerServiceWorker update detection", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("does not report an update for a fresh install with no prior controller", async () => {
    const registration = createFakeRegistration();
    const container = createFakeContainer(registration, null);
    vi.stubGlobal("navigator", { serviceWorker: container });
    const onUpdateAvailable = vi.fn();

    await registerServiceWorker({ onUpdateAvailable });

    const installingWorker = createFakeWorker("installing");
    registration.installing = installingWorker;
    registration.dispatchEvent(new Event("updatefound"));
    installingWorker.state = "installed";
    installingWorker.dispatchEvent(new Event("statechange"));

    expect(onUpdateAvailable).not.toHaveBeenCalled();
  });

  it("reports an update already waiting at registration time", async () => {
    const waitingWorker = createFakeWorker("installed");
    const registration = createFakeRegistration();
    registration.waiting = waitingWorker;
    const container = createFakeContainer(
      registration,
      createFakeWorker("activated"),
    );
    vi.stubGlobal("navigator", { serviceWorker: container });
    const onUpdateAvailable = vi.fn();

    await registerServiceWorker({ onUpdateAvailable });

    expect(onUpdateAvailable).toHaveBeenCalledTimes(1);
    const applyUpdate = onUpdateAvailable.mock.calls[0]?.[0] as () => void;
    applyUpdate();
    expect(waitingWorker.postMessage).toHaveBeenCalledWith("SKIP_WAITING");
  });

  it("reports an update once a new worker finishes installing over an existing controller", async () => {
    const registration = createFakeRegistration();
    const container = createFakeContainer(
      registration,
      createFakeWorker("activated"),
    );
    vi.stubGlobal("navigator", { serviceWorker: container });
    const onUpdateAvailable = vi.fn();

    await registerServiceWorker({ onUpdateAvailable });

    const installingWorker = createFakeWorker("installing");
    registration.installing = installingWorker;
    registration.dispatchEvent(new Event("updatefound"));
    expect(onUpdateAvailable).not.toHaveBeenCalled();

    installingWorker.state = "installed";
    installingWorker.dispatchEvent(new Event("statechange"));

    expect(onUpdateAvailable).toHaveBeenCalledTimes(1);
    const applyUpdate = onUpdateAvailable.mock.calls[0]?.[0] as () => void;
    applyUpdate();
    expect(installingWorker.postMessage).toHaveBeenCalledWith("SKIP_WAITING");
  });

  it("does not reload when the controller changes without an update having been requested", async () => {
    const registration = createFakeRegistration();
    const container = createFakeContainer(registration, null);
    vi.stubGlobal("navigator", { serviceWorker: container });
    const reload = vi.fn();
    vi.stubGlobal("location", { reload });

    // `clients.claim()` in the service worker fires controllerchange for
    // the ordinary first activation too — that must never force a reload.
    await registerServiceWorker();

    container.dispatchEvent(new Event("controllerchange"));

    expect(reload).not.toHaveBeenCalled();
  });

  it("reloads the page exactly once after an update is applied", async () => {
    const waitingWorker = createFakeWorker("installed");
    const registration = createFakeRegistration();
    registration.waiting = waitingWorker;
    const container = createFakeContainer(
      registration,
      createFakeWorker("activated"),
    );
    vi.stubGlobal("navigator", { serviceWorker: container });
    const reload = vi.fn();
    vi.stubGlobal("location", { reload });
    const onUpdateAvailable = vi.fn();

    await registerServiceWorker({ onUpdateAvailable });
    const applyUpdate = onUpdateAvailable.mock.calls[0]?.[0] as () => void;
    applyUpdate();

    container.dispatchEvent(new Event("controllerchange"));
    container.dispatchEvent(new Event("controllerchange"));

    expect(reload).toHaveBeenCalledTimes(1);
  });
});

// US-010: Offer a non-blocking PWA update.
describe("createUpdateCoordinator", () => {
  it("starts with no update available", () => {
    const updateCoordinator = createUpdateCoordinator();

    expect(updateCoordinator.getState()).toEqual({ available: false });
  });

  it("becomes available once an update is marked", () => {
    const updateCoordinator = createUpdateCoordinator();

    updateCoordinator.markAvailable(vi.fn());

    expect(updateCoordinator.getState()).toEqual({ available: true });
  });

  it("notifies subscribers exactly once when marked available", () => {
    const updateCoordinator = createUpdateCoordinator();
    const seenStates: Array<ReturnType<typeof updateCoordinator.getState>> = [];
    updateCoordinator.subscribe((state) => seenStates.push(state));

    updateCoordinator.markAvailable(vi.fn());
    updateCoordinator.markAvailable(vi.fn());

    expect(seenStates).toEqual([{ available: true }]);
  });

  it("applies the most recently marked update", () => {
    const updateCoordinator = createUpdateCoordinator();
    const firstApply = vi.fn();
    const secondApply = vi.fn();

    updateCoordinator.markAvailable(firstApply);
    updateCoordinator.markAvailable(secondApply);
    updateCoordinator.apply();

    expect(secondApply).toHaveBeenCalledTimes(1);
    expect(firstApply).not.toHaveBeenCalled();
  });

  it("does nothing when applied before any update was marked", () => {
    const updateCoordinator = createUpdateCoordinator();

    expect(() => updateCoordinator.apply()).not.toThrow();
  });
});

// US-010: Offer a non-blocking PWA update.
describe("shouldOfferUpdate", () => {
  it("offers the update when idle and an update is available", () => {
    expect(shouldOfferUpdate(false, true)).toBe(true);
  });

  it("never offers the update during an active transfer", () => {
    expect(shouldOfferUpdate(true, true)).toBe(false);
  });

  it("does not offer anything when no update is available, even while idle", () => {
    expect(shouldOfferUpdate(false, false)).toBe(false);
  });

  it("does not offer anything when no update is available during a transfer", () => {
    expect(shouldOfferUpdate(true, false)).toBe(false);
  });
});
