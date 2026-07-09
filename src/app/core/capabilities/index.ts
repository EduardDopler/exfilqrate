// Unavailable-feature explanation (see system-use-cases.adoc SI-6,
// use-case-uc-11 BR-003/BR-004). Reports the state of every capability
// SI-6's Diagnostics Report Schema names — camera, required Web APIs, QR
// support, and JAB — each with an explanation and, where one exists, a
// recovery action. References the global `navigator`/`crypto`/`Worker`
// directly, following the same pattern as `core/media`/`core/pwa`
// (stubbable in tests via `vi.stubGlobal`). @see US-052

/** One capability's reported state: whether it is available, a
 * user-facing explanation either way, and a recovery action when one
 * exists (UC-11 BR-004: "explain the state and, if possible, the recovery
 * action"). */
export interface CapabilityStatus {
  readonly available: boolean;
  readonly explanation: string;
  readonly recoveryHint?: string;
}

export interface CapabilitiesSnapshot {
  readonly camera: CapabilityStatus;
  readonly webApis: CapabilityStatus;
  readonly qr: CapabilityStatus;
  readonly jab: CapabilityStatus;
}

const MODERN_BROWSER_RECOVERY_HINT =
  "Use a current version of a modern browser (Chrome, Edge, Firefox, or Safari).";

/** JAB is visible but always disabled in v1 (UC-11 BR-003) — a deliberate
 * scope choice, not a browser limitation, so no recovery action applies.
 * Wording matches `sender/settings.ts`'s existing JAB explanation
 * (US-027) for consistency. */
const JAB_STATUS: CapabilityStatus = {
  available: false,
  explanation: "JAB will arrive in a later version.",
};

function webApisStatus(): CapabilityStatus {
  if (typeof crypto?.subtle?.digest === "function") {
    return {
      available: true,
      explanation: "Required Web APIs (Web Crypto) are available.",
    };
  }
  return {
    available: false,
    explanation:
      "This browser is missing the Web Crypto API needed to verify transfers.",
    recoveryHint: MODERN_BROWSER_RECOVERY_HINT,
  };
}

function qrStatus(): CapabilityStatus {
  if (typeof Worker !== "undefined") {
    return {
      available: true,
      explanation: "QR barcode scanning is available.",
    };
  }
  return {
    available: false,
    explanation: "This browser lacks the support needed to scan QR barcodes.",
    recoveryHint: MODERN_BROWSER_RECOVERY_HINT,
  };
}

async function cameraStatus(): Promise<CapabilityStatus> {
  const mediaDevices = navigator.mediaDevices;
  if (!mediaDevices?.getUserMedia) {
    return {
      available: false,
      explanation: "Camera access is missing or unsupported in this browser.",
      recoveryHint: `${MODERN_BROWSER_RECOVERY_HINT} Camera access also requires HTTPS.`,
    };
  }

  const permissions = navigator.permissions;
  if (!permissions?.query) {
    // No way to check without prompting — US-030 requests it for real
    // when Receiver mode starts.
    return {
      available: true,
      explanation: "Camera access will be requested when Receiver mode starts.",
    };
  }

  try {
    const status = await permissions.query({
      name: "camera" as PermissionName,
    });
    if (status.state === "denied") {
      return {
        available: false,
        explanation: "Camera access is blocked for this site.",
        recoveryHint:
          "Update this site's camera permission in your browser settings, then refresh.",
      };
    }
    return {
      available: true,
      explanation: "Camera access will be requested when Receiver mode starts.",
    };
  } catch {
    return {
      available: true,
      explanation: "Camera access will be requested when Receiver mode starts.",
    };
  }
}

/**
 * Probes every capability SI-6's Diagnostics report names. Only the
 * camera check is genuinely async (a `navigator.permissions.query`, which
 * — unlike `getUserMedia` — never itself prompts the user). @see US-052
 */
export async function probeCapabilities(): Promise<CapabilitiesSnapshot> {
  return {
    camera: await cameraStatus(),
    webApis: webApisStatus(),
    qr: qrStatus(),
    jab: JAB_STATUS,
  };
}
