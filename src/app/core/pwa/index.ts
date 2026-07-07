// Offline PWA caching (see arc42 04_solution_strategy.adoc, "Service Worker
// Resource Cache"). Implements US-007: register the network-first service
// worker (`public/sw.js`) that lets Sender and Receiver mode both keep
// working after the app has been loaded once online.

/**
 * Registers the offline-caching service worker, if the browser supports it.
 * Safe to call on every load: browsers no-op re-registration when the
 * script URL and scope are unchanged. @see US-007
 */
export function registerServiceWorker(): void {
  if (!("serviceWorker" in navigator)) {
    return;
  }

  void navigator.serviceWorker.register("/sw.js");
}
