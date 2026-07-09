import { afterEach, describe, expect, it, vi } from "vitest";
import { probeCapabilities } from "./index";

// US-052: Explain unavailable features and capabilities.
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("probeCapabilities — camera", () => {
  it("reports unavailable when the browser has no getUserMedia at all", async () => {
    vi.stubGlobal("navigator", {});

    const snapshot = await probeCapabilities();

    expect(snapshot.camera.available).toBe(false);
    expect(snapshot.camera.explanation).toMatch(/camera/i);
    expect(snapshot.camera.recoveryHint).toBeDefined();
  });

  it("reports available without prompting when the Permissions API is unsupported", async () => {
    vi.stubGlobal("navigator", {
      mediaDevices: { getUserMedia: vi.fn() },
    });

    const snapshot = await probeCapabilities();

    expect(snapshot.camera.available).toBe(true);
  });

  it("reports unavailable with recovery guidance when permission is denied", async () => {
    vi.stubGlobal("navigator", {
      mediaDevices: { getUserMedia: vi.fn() },
      permissions: { query: vi.fn().mockResolvedValue({ state: "denied" }) },
    });

    const snapshot = await probeCapabilities();

    expect(snapshot.camera.available).toBe(false);
    expect(snapshot.camera.explanation).toMatch(/blocked/i);
    expect(snapshot.camera.recoveryHint).toBeDefined();
  });

  it("reports available when permission is already granted", async () => {
    vi.stubGlobal("navigator", {
      mediaDevices: { getUserMedia: vi.fn() },
      permissions: { query: vi.fn().mockResolvedValue({ state: "granted" }) },
    });

    const snapshot = await probeCapabilities();

    expect(snapshot.camera.available).toBe(true);
  });

  it("reports available when permission has not been requested yet", async () => {
    vi.stubGlobal("navigator", {
      mediaDevices: { getUserMedia: vi.fn() },
      permissions: { query: vi.fn().mockResolvedValue({ state: "prompt" }) },
    });

    const snapshot = await probeCapabilities();

    expect(snapshot.camera.available).toBe(true);
  });
});

describe("probeCapabilities — required Web APIs", () => {
  it("reports available when Web Crypto's digest function exists", async () => {
    vi.stubGlobal("navigator", {});
    vi.stubGlobal("crypto", { subtle: { digest: vi.fn() } });

    const snapshot = await probeCapabilities();

    expect(snapshot.webApis.available).toBe(true);
  });

  it("reports unavailable with recovery guidance when Web Crypto is missing", async () => {
    vi.stubGlobal("navigator", {});
    vi.stubGlobal("crypto", {});

    const snapshot = await probeCapabilities();

    expect(snapshot.webApis.available).toBe(false);
    expect(snapshot.webApis.explanation).toMatch(/crypto/i);
    expect(snapshot.webApis.recoveryHint).toBeDefined();
  });
});

describe("probeCapabilities — QR support", () => {
  it("reports available when Worker exists", async () => {
    vi.stubGlobal("navigator", {});
    vi.stubGlobal("Worker", class {});

    const snapshot = await probeCapabilities();

    expect(snapshot.qr.available).toBe(true);
  });

  it("reports unavailable with recovery guidance when Worker is missing", async () => {
    vi.stubGlobal("navigator", {});
    vi.stubGlobal("Worker", undefined);

    const snapshot = await probeCapabilities();

    expect(snapshot.qr.available).toBe(false);
    expect(snapshot.qr.explanation).toMatch(/qr/i);
    expect(snapshot.qr.recoveryHint).toBeDefined();
  });
});

describe("probeCapabilities — JAB", () => {
  it("is always reported unavailable, with no recovery action", async () => {
    vi.stubGlobal("navigator", {});

    const snapshot = await probeCapabilities();

    expect(snapshot.jab.available).toBe(false);
    expect(snapshot.jab.explanation).toBe(
      "JAB will arrive in a later version.",
    );
    expect(snapshot.jab.recoveryHint).toBeUndefined();
  });
});
