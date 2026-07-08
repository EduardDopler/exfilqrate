import { describe, expect, it } from "vitest";
import { createAimingGuidance } from "./aiming";

// US-034: Show contextual aiming guidance.
describe("createAimingGuidance", () => {
  it("starts with no detection and no hint", () => {
    const guidance = createAimingGuidance();

    expect(guidance.getState()).toEqual({
      barcodeDetected: false,
      hint: undefined,
    });
  });

  it("reflects the most recent scan attempt's detection outcome", () => {
    const guidance = createAimingGuidance();

    guidance.recordScanAttempt(true);
    expect(guidance.getState().barcodeDetected).toBe(true);

    guidance.recordScanAttempt(false);
    expect(guidance.getState().barcodeDetected).toBe(false);
  });

  it("shows no hint yet before enough samples have been collected", () => {
    const guidance = createAimingGuidance();

    guidance.recordScanAttempt(false);
    guidance.recordScanAttempt(false);

    expect(guidance.getState().hint).toBeUndefined();
  });

  it("hints to move closer/reduce glare when no recent scan found a barcode", () => {
    const guidance = createAimingGuidance();

    for (let i = 0; i < 5; i++) {
      guidance.recordScanAttempt(false);
    }

    expect(guidance.getState().hint).toMatch(/move the camera/i);
  });

  it("hints to hold steadier when detection is inconsistent", () => {
    const guidance = createAimingGuidance();

    // 2 of 5 found -> 40% success rate, below the consistent threshold.
    guidance.recordScanAttempt(true);
    guidance.recordScanAttempt(false);
    guidance.recordScanAttempt(true);
    guidance.recordScanAttempt(false);
    guidance.recordScanAttempt(false);

    expect(guidance.getState().hint).toMatch(/hold the camera steadier/i);
  });

  it("shows no hint once detection is consistent", () => {
    const guidance = createAimingGuidance();

    for (let i = 0; i < 6; i++) {
      guidance.recordScanAttempt(true);
    }

    expect(guidance.getState().hint).toBeUndefined();
  });

  it("uses only a rolling window of recent attempts, not the whole history", () => {
    const guidance = createAimingGuidance();

    for (let i = 0; i < 10; i++) {
      guidance.recordScanAttempt(false);
    }
    expect(guidance.getState().hint).toMatch(/move the camera/i);

    // 10 consecutive successes should push the failing window out entirely.
    for (let i = 0; i < 10; i++) {
      guidance.recordScanAttempt(true);
    }
    expect(guidance.getState().hint).toBeUndefined();
  });

  it("notifies subscribers only when the state actually changes", () => {
    const guidance = createAimingGuidance();
    let notifications = 0;
    guidance.subscribe(() => {
      notifications += 1;
    });

    guidance.recordScanAttempt(true);
    guidance.recordScanAttempt(true); // no change: still detected, still no hint

    expect(notifications).toBe(1);
  });
});
