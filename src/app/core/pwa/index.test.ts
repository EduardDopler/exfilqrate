import { afterEach, describe, expect, it, vi } from "vitest";
import { registerServiceWorker } from "./index";

// US-007: Offline-capable PWA caching.
describe("registerServiceWorker", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("registers /sw.js when the browser supports service workers", () => {
    const register = vi.fn();
    vi.stubGlobal("navigator", { serviceWorker: { register } });

    registerServiceWorker();

    expect(register).toHaveBeenCalledWith("/sw.js");
  });

  it("does nothing when the browser has no service worker support", () => {
    vi.stubGlobal("navigator", {});

    expect(() => registerServiceWorker()).not.toThrow();
  });
});
