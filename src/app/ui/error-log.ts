// Shared "an error was shown to the user" logging (see US-059's
// adjustment): every panel that surfaces an ERR_* message in the DOM also
// warns via the debug logger, so a developer with logging enabled sees
// every user-visible error, even one they did not reproduce themselves.
// Mode-agnostic — used by both sender and receiver panels — hence its own
// `"ui"` namespace rather than one of the per-boundary loggers. @see US-059

import { createLogger } from "../core/log";

const logger = createLogger("ui");

/**
 * Warns that `text` — an error message already displayed in the DOM — was
 * shown to the user. A no-op unless debug logging is enabled, same as
 * every other `core/log` call.
 */
export function logDisplayedError(text: string): void {
  logger.warn("error-displayed", { text });
}
