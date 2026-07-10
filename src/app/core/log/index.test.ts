// @see US-059
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createLogger,
  DEBUG_STORAGE_KEY,
  isDebugLoggingEnabled,
} from "./index";

function stubLocation(search: string): void {
  vi.stubGlobal("location", { search } as unknown as Location);
}

function stubLocalStorage(store: Record<string, string> = {}): void {
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => {
      store[key] = value;
    },
  } as unknown as Storage);
}

describe("isDebugLoggingEnabled", () => {
  beforeEach(() => {
    stubLocation("");
    stubLocalStorage();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("is disabled by default", () => {
    expect(isDebugLoggingEnabled()).toBe(false);
  });

  it("is enabled via a ?debug URL parameter", () => {
    stubLocation("?debug");
    expect(isDebugLoggingEnabled()).toBe(true);
  });

  it("is enabled via a localStorage flag", () => {
    stubLocalStorage({ [DEBUG_STORAGE_KEY]: "true" });
    expect(isDebugLoggingEnabled()).toBe(true);
  });

  it("stays disabled when localStorage carries an unrelated or falsy value", () => {
    stubLocalStorage({ [DEBUG_STORAGE_KEY]: "false" });
    expect(isDebugLoggingEnabled()).toBe(false);
  });

  it("is not enabled when location/localStorage throw", () => {
    vi.stubGlobal("location", {
      get search(): string {
        throw new Error("blocked");
      },
    } as unknown as Location);
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
    } as unknown as Storage);
    expect(isDebugLoggingEnabled()).toBe(false);
  });
});

describe("createLogger", () => {
  beforeEach(() => {
    stubLocation("");
    stubLocalStorage();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("logs nothing by default", () => {
    const debugSpy = vi.spyOn(console, "debug").mockImplementation(() => {});
    const logger = createLogger("encode");

    logger.log("frame-encode-failed", { byteLength: 42 });

    expect(debugSpy).not.toHaveBeenCalled();
  });

  it("logs a namespaced, structured message once enabled", () => {
    stubLocation("?debug");
    const debugSpy = vi.spyOn(console, "debug").mockImplementation(() => {});
    const logger = createLogger("checksum");

    logger.log("checksum-mismatch", { frameType: "D" });

    expect(debugSpy).toHaveBeenCalledWith(
      "[exfilqrate:checksum]",
      "checksum-mismatch",
      { frameType: "D" },
    );
  });

  it("logs nothing via info or warn by default", () => {
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const logger = createLogger("app");

    logger.info("debug-logging-enabled");
    logger.warn("capability-camera", { available: false });

    expect(infoSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it("logs via console.info once enabled", () => {
    stubLocation("?debug");
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    const logger = createLogger("app");

    logger.info("capability-camera", { available: true });

    expect(infoSpy).toHaveBeenCalledWith(
      "[exfilqrate:app]",
      "capability-camera",
      {
        available: true,
      },
    );
  });

  it("logs via console.warn once enabled", () => {
    stubLocation("?debug");
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const logger = createLogger("app");

    logger.warn("capability-webApis", { available: false });

    expect(warnSpy).toHaveBeenCalledWith(
      "[exfilqrate:app]",
      "capability-webApis",
      {
        available: false,
      },
    );
  });

  it("never receives payload bytes or text in its type, only metadata", () => {
    // Type-level guarantee: LogMeta only allows string/number/boolean
    // values, so a caller cannot pass a Uint8Array or raw text through it
    // without a type error. This test exercises the runtime shape that
    // satisfies that type.
    stubLocation("?debug");
    const debugSpy = vi.spyOn(console, "debug").mockImplementation(() => {});
    const logger = createLogger("decode");

    logger.log("frame-decode-failed", {
      reason: "invalid-base64",
      approxByteLength: 128,
    });

    expect(debugSpy).toHaveBeenCalledWith(
      "[exfilqrate:decode]",
      "frame-decode-failed",
      { reason: "invalid-base64", approxByteLength: 128 },
    );
  });
});
