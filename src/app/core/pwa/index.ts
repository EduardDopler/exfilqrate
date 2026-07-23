// Offline PWA caching (see arc42 04_solution_strategy.adoc, "Service Worker
// Resource Cache"). Implements US-007: register the network-first service
// worker (`public/sw.js`) that lets Sender and Receiver mode both keep
// working after the app has been loaded once online. Also implements
// US-010: detect when a newer version has finished installing and offer a
// non-blocking update, instead of the worker silently taking over.

/** Activates a waiting service worker and lets the resulting page reload. */
export type ApplyUpdate = () => void;

export interface RegisterServiceWorkerOptions {
  /**
   * Called once a new service worker has finished installing and is ready
   * to take over — i.e. an update, not the very first install. Call the
   * provided `applyUpdate` once it is safe to do so (never during an
   * active transfer, per US-010); the page reloads once the new worker
   * takes control.
   */
  onUpdateAvailable?: (applyUpdate: ApplyUpdate) => void;
}

/**
 * Registers the offline-caching service worker, if the browser supports it.
 * Safe to call on every load: browsers no-op re-registration when the
 * script URL and scope are unchanged. @see US-007
 */
export async function registerServiceWorker(
  options: RegisterServiceWorkerOptions = {},
): Promise<void> {
  if (!("serviceWorker" in navigator)) {
    return;
  }

  const notifyIfUpdate = (worker: ServiceWorker | null): void => {
    // A worker reaching "installed" (or already sitting there as
    // `waiting`) only means an *update* is available if some other worker
    // is already controlling this page — otherwise it's just the ordinary
    // first install completing.
    if (worker && navigator.serviceWorker.controller) {
      options.onUpdateAvailable?.(() => {
        updateRequested = true;
        worker.postMessage("SKIP_WAITING");
      });
    }
  };

  // `clients.claim()` in the service worker's `activate` handler fires
  // `controllerchange` even for the very first, ordinary activation — not
  // just a genuine update. Only reload once the app itself asked for the
  // update (via `applyUpdate`, below), so an unrelated claim never forces
  // an unexpected reload.
  let updateRequested = false;
  let hasReloaded = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!updateRequested || hasReloaded) {
      return;
    }
    hasReloaded = true;
    location.reload();
  });

  // BASE_URL env var is needed for deployments where the app is not served
  // from the root directory (e.g. GitHub Pages).
  const registration = await navigator.serviceWorker.register(
    `${import.meta.env.BASE_URL}sw.js`,
  );

  notifyIfUpdate(registration.waiting);

  registration.addEventListener("updatefound", () => {
    const installingWorker = registration.installing;
    installingWorker?.addEventListener("statechange", () => {
      if (installingWorker.state === "installed") {
        notifyIfUpdate(installingWorker);
      }
    });
  });
}

/** Snapshot of whether a downloaded update is ready to activate. */
export interface UpdateStateSnapshot {
  readonly available: boolean;
}

export type UpdateStateListener = (state: UpdateStateSnapshot) => void;

export interface UpdateCoordinator {
  /** Returns the current, immutable state snapshot. */
  getState(): UpdateStateSnapshot;
  /** Registers a listener called after every state change. Returns an unsubscribe function. */
  subscribe(listener: UpdateStateListener): () => void;
  /** Records that a newly installed update is ready to activate. */
  markAvailable(applyUpdate: ApplyUpdate): void;
  /** Activates the most recently marked update, if any. */
  apply(): void;
}

/**
 * Creates a coordinator that bridges service-worker update detection
 * (`registerServiceWorker`'s `onUpdateAvailable` callback) to the UI.
 * @see US-010
 */
export function createUpdateCoordinator(): UpdateCoordinator {
  let state: UpdateStateSnapshot = { available: false };
  let pendingApply: ApplyUpdate | null = null;
  const listeners = new Set<UpdateStateListener>();

  return {
    getState() {
      return state;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    markAvailable(applyUpdate) {
      pendingApply = applyUpdate;
      if (state.available) {
        return;
      }
      state = { available: true };
      for (const listener of listeners) {
        listener(state);
      }
    },
    apply() {
      pendingApply?.();
    },
  };
}

/**
 * Whether a non-blocking update action should be offered right now: only
 * when an update is actually available, and never while a transfer is
 * active. @see US-010
 */
export function shouldOfferUpdate(
  transferActive: boolean,
  updateAvailable: boolean,
): boolean {
  return updateAvailable && !transferActive;
}
