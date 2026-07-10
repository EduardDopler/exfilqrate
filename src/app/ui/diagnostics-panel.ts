// About/Diagnostics area (see arc42 05_building_block_view.adoc — UI
// Rendering Core; system-use-cases.adoc SI-6). Mode-agnostic and always
// visible — either actor can open it to diagnose a version mismatch or a
// stale offline cache (UC-11). Shows the semantic app version and the
// integer protocol version as two separate fields (never concatenated),
// per `SYS-SI6-001`, plus the state of every capability the app depends on
// — camera, required Web APIs, QR support, and JAB — each explained with a
// recovery action where one exists (`SYS-SI6-005`, UC-11 BR-003/BR-004).
// Logic lives in `../core/app-info` and `../core/capabilities`; this
// module is presentation only. @see US-050, US-052
//
// The same data is also announced to the debug log on startup (a no-op
// unless debug logging is enabled, see `core/log`): versions and available
// capabilities at `log` (routine), an unavailable capability other than
// JAB (an expected, disabled-by-design exception) at `warn`, and camera
// specifically at `info` when available-but-unrequested or `warn` when
// blocked/unsupported — so a developer with logging on sees the same
// picture as this panel without opening it. @see US-059

import { getAppVersion, getProtocolVersion } from "../core/app-info";
import {
  probeCapabilities,
  type CapabilitiesSnapshot,
  type CapabilityStatus,
} from "../core/capabilities";
import { createLogger } from "../core/log";

const logger = createLogger("diagnostics");

const CAPABILITY_LABELS: Record<keyof CapabilitiesSnapshot, string> = {
  camera: "Camera",
  webApis: "Required Web APIs",
  qr: "QR barcode support",
  jab: "JAB barcode format",
};

/**
 * Logs one capability's state at the level `SYS-SI6-001`'s startup
 * announcement calls for: camera always at `info` (available) or `warn`
 * (blocked/unsupported), other capabilities at `log` when available or
 * `warn` when not — except JAB, which is unavailable by design in v1, so
 * it never warns. @see US-059
 */
function logCapability(
  key: keyof CapabilitiesSnapshot,
  status: CapabilityStatus,
): void {
  const meta = {
    available: status.available,
    explanation: status.explanation,
    recoveryHint: status.recoveryHint,
  };
  if (key === "camera") {
    if (status.available) {
      logger.info("capability-camera", meta);
    } else {
      logger.warn("capability-camera", meta);
    }
    return;
  }
  if (!status.available && key !== "jab") {
    logger.warn(`capability-${key}`, meta);
    return;
  }
  logger.log(`capability-${key}`, meta);
}

/**
 * Renders the About/Diagnostics disclosure into `container`, replacing any
 * prior content. A native `<details>/<summary>` needs no extra ARIA for its
 * own open/close state (same pattern as the verification hash disclosure,
 * US-043). Capability probing is asynchronous (the camera check queries
 * `navigator.permissions` without prompting); the capability list appears
 * once it resolves. @see US-050, US-052
 */
export function renderDiagnostics(container: HTMLElement): void {
  container.replaceChildren();

  const appVersion = getAppVersion();
  const protocolVersion = getProtocolVersion();
  logger.log("diagnostics-versions", { appVersion, protocolVersion });

  const details = document.createElement("details");
  details.className = "diagnostics-panel";

  const summary = document.createElement("summary");
  summary.textContent = "About / Diagnostics";
  details.append(summary);

  const versions = document.createElement("dl");
  versions.className = "diagnostics-panel__versions";
  addField(versions, "App version", appVersion);
  addField(versions, "Protocol version", String(protocolVersion));
  details.append(versions);

  const capabilities = document.createElement("dl");
  capabilities.className = "diagnostics-panel__capabilities";
  details.append(capabilities);

  container.append(details);

  void probeCapabilities().then((snapshot) => {
    for (const key of Object.keys(CAPABILITY_LABELS) as Array<
      keyof CapabilitiesSnapshot
    >) {
      addCapabilityField(capabilities, CAPABILITY_LABELS[key], snapshot[key]);
      logCapability(key, snapshot[key]);
    }
  });
}

function addField(list: HTMLDListElement, term: string, value: string): void {
  const dt = document.createElement("dt");
  dt.textContent = term;
  const dd = document.createElement("dd");
  dd.textContent = value;
  list.append(dt, dd);
}

function addCapabilityField(
  list: HTMLDListElement,
  term: string,
  status: CapabilityStatus,
): void {
  const value = status.available
    ? status.explanation
    : `Unavailable — ${status.explanation}${
        status.recoveryHint ? ` ${status.recoveryHint}` : ""
      }`;
  addField(list, term, value);
}
