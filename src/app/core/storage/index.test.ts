import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CALIBRATION_STORAGE_KEY,
  ERR_STORAGE_UNAVAILABLE,
  readCalibrationResult,
  writeCalibrationResult,
  type CalibrationStorageRecord,
} from "./index";

// US-047
function createFakeLocalStorage(): Storage {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => store.clear(),
    key: () => null,
    get length() {
      return store.size;
    },
  } as Storage;
}

const record: CalibrationStorageRecord = {
  v: 1,
  timestamp: 1_720_000_000_000,
  deviceLabel: "Test Device",
  format: "QR",
  frameRate: 5,
  eccLevel: "Q",
  symbolDensity: 25,
  measuredDecodeRate: 0.95,
  estimatedThroughputBps: 1200,
  recommendedPreset: "Balanced",
};

describe("writeCalibrationResult", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("stores only the allowlisted fields under exfilqrate_calibration_v1", () => {
    const storage = createFakeLocalStorage();
    vi.stubGlobal("localStorage", storage);

    const outcome = writeCalibrationResult(record);
    expect(outcome).toEqual({ ok: true });

    const raw = storage.getItem(CALIBRATION_STORAGE_KEY);
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw as string) as Record<string, unknown>;
    expect(Object.keys(parsed).sort()).toEqual(
      [
        "deviceLabel",
        "eccLevel",
        "estimatedThroughputBps",
        "format",
        "frameRate",
        "measuredDecodeRate",
        "recommendedPreset",
        "symbolDensity",
        "timestamp",
        "v",
      ].sort(),
    );
  });

  it("never stores payload content, real transfer metadata, or camera frames", () => {
    const storage = createFakeLocalStorage();
    vi.stubGlobal("localStorage", storage);

    writeCalibrationResult(record);
    const raw = storage.getItem(CALIBRATION_STORAGE_KEY) as string;
    expect(raw).not.toMatch(/payload|transferId|frameBytes|camera/i);
  });

  it("surfaces ERR_STORAGE_UNAVAILABLE gracefully when storage is blocked or over quota", () => {
    const storage = createFakeLocalStorage();
    vi.spyOn(storage, "setItem").mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });
    vi.stubGlobal("localStorage", storage);

    const outcome = writeCalibrationResult(record);
    expect(outcome).toEqual({ ok: false, code: ERR_STORAGE_UNAVAILABLE });
  });
});

// US-048
describe("readCalibrationResult", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns the stored result when its protocol version matches", () => {
    const storage = createFakeLocalStorage();
    vi.stubGlobal("localStorage", storage);
    writeCalibrationResult(record);

    expect(readCalibrationResult(1)).toEqual({ status: "valid", record });
  });

  it("returns none when nothing is stored", () => {
    const storage = createFakeLocalStorage();
    vi.stubGlobal("localStorage", storage);

    expect(readCalibrationResult(1)).toEqual({ status: "none" });
  });

  it("treats a protocol version mismatch as expired and deletes the key", () => {
    const storage = createFakeLocalStorage();
    vi.stubGlobal("localStorage", storage);
    writeCalibrationResult(record);

    expect(readCalibrationResult(2)).toEqual({ status: "expired" });
    expect(storage.getItem(CALIBRATION_STORAGE_KEY)).toBeNull();
  });

  it("treats malformed JSON as no result and deletes the key (silent recovery)", () => {
    const storage = createFakeLocalStorage();
    vi.stubGlobal("localStorage", storage);
    storage.setItem(CALIBRATION_STORAGE_KEY, "{not valid json");

    expect(readCalibrationResult(1)).toEqual({ status: "none" });
    expect(storage.getItem(CALIBRATION_STORAGE_KEY)).toBeNull();
  });

  it("treats a value failing schema validation as no result and deletes the key", () => {
    const storage = createFakeLocalStorage();
    vi.stubGlobal("localStorage", storage);
    storage.setItem(
      CALIBRATION_STORAGE_KEY,
      JSON.stringify({ v: 1, format: "JAB" }),
    );

    expect(readCalibrationResult(1)).toEqual({ status: "none" });
    expect(storage.getItem(CALIBRATION_STORAGE_KEY)).toBeNull();
  });
});
