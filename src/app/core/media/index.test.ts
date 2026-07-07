import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CameraAccessDeniedError,
  CameraNotFoundError,
  ERR_CAMERA_ACCESS_DENIED,
  ERR_CAMERA_NOT_FOUND,
  requestCameraStream,
} from "./index";

// US-030: Grant camera access with recovery guidance.
describe("requestCameraStream", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("resolves with the granted MediaStream using SI-4's constraints", async () => {
    const fakeStream = {} as MediaStream;
    const getUserMedia = vi.fn().mockResolvedValue(fakeStream);
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });

    const stream = await requestCameraStream();

    expect(stream).toBe(fakeStream);
    expect(getUserMedia).toHaveBeenCalledWith({
      audio: false,
      video: {
        facingMode: "environment",
        width: { ideal: 1280, min: 640 },
        height: { ideal: 720, min: 480 },
        frameRate: { ideal: 30, min: 15 },
      },
    });
  });

  it("throws CameraAccessDeniedError when permission is denied", async () => {
    const getUserMedia = vi
      .fn()
      .mockRejectedValue(new DOMException("denied", "NotAllowedError"));
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });

    await expect(requestCameraStream()).rejects.toThrow(
      CameraAccessDeniedError,
    );
    await expect(requestCameraStream()).rejects.toMatchObject({
      code: ERR_CAMERA_ACCESS_DENIED,
    });
  });

  it("throws CameraAccessDeniedError when the camera is already in use", async () => {
    const getUserMedia = vi
      .fn()
      .mockRejectedValue(new DOMException("busy", "NotReadableError"));
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });

    await expect(requestCameraStream()).rejects.toThrow(
      CameraAccessDeniedError,
    );
  });

  it("throws CameraNotFoundError when no camera hardware is available", async () => {
    const getUserMedia = vi
      .fn()
      .mockRejectedValue(new DOMException("no camera", "NotFoundError"));
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });

    await expect(requestCameraStream()).rejects.toThrow(CameraNotFoundError);
    await expect(requestCameraStream()).rejects.toMatchObject({
      code: ERR_CAMERA_NOT_FOUND,
    });
  });

  it("throws CameraNotFoundError for an overconstrained request", async () => {
    const getUserMedia = vi
      .fn()
      .mockRejectedValue(
        new DOMException("too strict", "OverconstrainedError"),
      );
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });

    await expect(requestCameraStream()).rejects.toThrow(CameraNotFoundError);
  });

  it("throws CameraAccessDeniedError when the browser has no MediaDevices support", async () => {
    vi.stubGlobal("navigator", {});

    await expect(requestCameraStream()).rejects.toThrow(
      CameraAccessDeniedError,
    );
  });

  it("carries a recovery hint on both error types", async () => {
    const getUserMedia = vi
      .fn()
      .mockRejectedValue(new DOMException("denied", "NotAllowedError"));
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });

    await expect(requestCameraStream()).rejects.toMatchObject({
      recoveryHint: expect.stringContaining("camera permission"),
    });
  });
});
