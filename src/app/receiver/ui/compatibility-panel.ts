// Protocol compatibility presentation (see system-use-cases.adoc SI-6,
// SI-1 `SYS-SI1-004`, use-case-uc-10). Shown only while `compatibility`'s
// state is `"blocked"`: explains the ERR_PROTO_MISMATCH result with both
// observed protocol versions and the recovery guidance. Logic lives in
// `../compatibility.ts`; this module is presentation only. @see US-051

import {
  ERR_PROTO_MISMATCH,
  formatProtocolMismatchMessage,
  PROTOCOL_MISMATCH_RECOVERY_HINT,
} from "../../core/protocol";
import { logDisplayedError } from "../../ui/error-log";
import type { ProtocolCompatibility } from "../compatibility";

/**
 * Renders the protocol-compatibility alert into `container`, replacing any
 * prior content. Hidden whenever `compatibility`'s state is `"compatible"`.
 * @see US-051
 */
export function renderProtocolCompatibility(
  container: HTMLElement,
  compatibility: ProtocolCompatibility,
): void {
  container.replaceChildren();
  container.classList.add("protocol-compatibility");
  container.setAttribute("role", "alert");
  container.setAttribute("aria-label", "Protocol compatibility");
  container.hidden = true;

  const message = document.createElement("p");
  message.className = "protocol-compatibility__message";
  container.append(message);

  const render = (): void => {
    const state = compatibility.getState();
    container.hidden = state.status !== "blocked";
    if (state.status !== "blocked") {
      message.textContent = "";
      return;
    }

    message.textContent = `${ERR_PROTO_MISMATCH}: ${formatProtocolMismatchMessage(
      state.senderVersion,
      state.receiverVersion,
    )} ${PROTOCOL_MISMATCH_RECOVERY_HINT}`;
    logDisplayedError(message.textContent);
  };

  render();
  compatibility.subscribe(render);
}
