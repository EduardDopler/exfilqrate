// Webcam Frame Capture (see arc42 05_building_block_view.adoc; system
// use cases SI-4). Requests the camera stream a receiver needs and turns a
// rejected `getUserMedia` promise into one of the two result codes the spec
// defines, each carrying the user-facing message and recovery hint from
// SI-4's "Error Handling & Recovery Hints". @see US-030

import { createLogger } from "../log";

/** Result code shown when camera access is missing, blocked, or unsupported. */
export const ERR_CAMERA_ACCESS_DENIED = "ERR_CAMERA_ACCESS_DENIED";

/** Result code shown when no camera hardware is available at all. */
export const ERR_CAMERA_NOT_FOUND = "ERR_CAMERA_NOT_FOUND";

/**
 * Camera access was missing, blocked, denied, or the browser/device does
 * not support it. No upload or recorded-media fallback exists in v1.
 * @see US-030
 */
export class CameraAccessDeniedError extends Error {
  readonly code = ERR_CAMERA_ACCESS_DENIED;
  readonly recoveryHint =
    "Camera access is required to receive. Update this site's camera permission, ensure no other app is using the camera, and try again.";

  constructor(message = "Camera access is missing, blocked, or unsupported.") {
    super(message);
    this.name = "CameraAccessDeniedError";
  }
}

/**
 * No camera hardware was found on this device. No upload or recorded-media
 * fallback exists in v1. @see US-030
 */
export class CameraNotFoundError extends Error {
  readonly code = ERR_CAMERA_NOT_FOUND;
  readonly recoveryHint =
    "Connect a camera to continue. No upload or recorded-media fallback exists in v1.";

  constructor(message = "No camera hardware detected on this device.") {
    super(message);
    this.name = "CameraNotFoundError";
  }
}

/** The exact constraints SI-4 specifies, to maximize frame rate and focus. */
const CAMERA_CONSTRAINTS: MediaStreamConstraints = {
  audio: false,
  video: {
    facingMode: "environment",
    width: { ideal: 1280, min: 640 },
    height: { ideal: 720, min: 480 },
    frameRate: { ideal: 30, min: 15 },
  },
};

const NOT_FOUND_ERROR_NAMES = new Set([
  "NotFoundError",
  "OverconstrainedError",
  "DevicesNotFoundError",
]);

function toCameraError(error: unknown): Error {
  const name = error instanceof Error ? error.name : undefined;
  if (name && NOT_FOUND_ERROR_NAMES.has(name)) {
    return new CameraNotFoundError();
  }
  return new CameraAccessDeniedError();
}

const logger = createLogger("camera");

/**
 * Requests the receiver's camera stream per SI-4, resolving with the granted
 * `MediaStream`. Rejects with {@link CameraAccessDeniedError} or
 * {@link CameraNotFoundError} — never with a raw `DOMException` — so callers
 * can match on error type alone. @see US-030
 */
export async function requestCameraStream(): Promise<MediaStream> {
  const mediaDevices = navigator.mediaDevices;
  if (!mediaDevices?.getUserMedia) {
    const error = new CameraAccessDeniedError();
    logger.log("camera-access-failed", { code: error.code });
    throw error;
  }

  try {
    return await mediaDevices.getUserMedia(CAMERA_CONSTRAINTS);
  } catch (rawError) {
    const error = toCameraError(rawError);
    logger.log("camera-access-failed", {
      code:
        error instanceof CameraNotFoundError
          ? ERR_CAMERA_NOT_FOUND
          : ERR_CAMERA_ACCESS_DENIED,
    });
    throw error;
  }
}
