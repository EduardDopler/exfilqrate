// Opt-in debug logging (see PRD "Observability and Debugging"). Off by
// default so normal use produces no console noise; enabled via a `?debug`
// URL parameter or a `localStorage` flag, whichever is set. Every logged
// event is namespaced to the boundary it came from and carries metadata
// only — sizes, indices, error names — never payload bytes or text, so
// enabling it can never leak transfer content. Three levels share the same
// gating and namespaced shape — `log` (`console.debug`, routine events),
// `info` (`console.info`, notable-but-fine), and `warn` (`console.warn`,
// worth a developer's attention: a missing capability or a user-visible
// error). @see US-059
//
// This module follows the established `core/pwa`/`core/media` convention:
// reference the global (`location`, `localStorage`, `console`) directly and
// stub it in tests via `vi.stubGlobal`, rather than taking it as a
// parameter.

/** `localStorage` key checked when no `?debug` URL parameter is present. */
export const DEBUG_STORAGE_KEY = "exfilqrate:debug";

/**
 * Whether debug logging is currently enabled: either the current URL carries
 * a `debug` query parameter (any value, including none), or the
 * `exfilqrate:debug` `localStorage` key is set to `"true"`. Both checks are
 * defensive against environments where `location`/`localStorage` are
 * unavailable or throw (e.g. storage disabled), treating that as "not
 * enabled" rather than propagating an error. @see US-059
 */
export function isDebugLoggingEnabled(): boolean {
  try {
    if (new URLSearchParams(location.search).has("debug")) {
      return true;
    }
  } catch {
    // `location` unavailable in this environment — fall through.
  }

  try {
    if (localStorage.getItem(DEBUG_STORAGE_KEY) === "true") {
      return true;
    }
  } catch {
    // `localStorage` unavailable or throwing (e.g. disabled) — fall through.
  }

  return false;
}

/** Metadata accompanying a logged event: sizes, indices, error names, and
 * similar facts only — never payload bytes or text. @see US-059 */
export type LogMeta = Record<string, string | number | boolean | undefined>;

export interface Logger {
  /**
   * Records `event` with optional `meta`, via `console.debug`, but only
   * when debug logging is enabled — a no-op otherwise, so callers never
   * need to guard their own call sites. Checked fresh on every call, so
   * toggling the opt-in takes effect without recreating the logger.
   */
  log(event: string, meta?: LogMeta): void;

  /**
   * Same gating and shape as `log`, but via `console.info` — for events
   * worth a step above routine (e.g. a capability that is available but
   * has not been exercised yet, such as an unrequested camera permission).
   */
  info(event: string, meta?: LogMeta): void;

  /**
   * Same gating and shape as `log`, but via `console.warn` — for events
   * that call for a developer's attention (a missing/blocked capability,
   * or an error already shown to the user in the DOM).
   */
  warn(event: string, meta?: LogMeta): void;
}

function logVia(
  method: "debug" | "info" | "warn",
  namespace: string,
  event: string,
  meta: LogMeta | undefined,
): void {
  if (!isDebugLoggingEnabled()) {
    return;
  }
  console[method](`[exfilqrate:${namespace}]`, event, meta ?? {});
}

/**
 * Creates a namespaced logger for one boundary (e.g. `"encode"`,
 * `"decode"`, `"checksum"`, `"protocol"`, `"camera"`, `"verification"`,
 * `"app"`, `"ui"`).
 * @see US-059
 */
export function createLogger(namespace: string): Logger {
  return {
    log(event, meta) {
      logVia("debug", namespace, event, meta);
    },
    info(event, meta) {
      logVia("info", namespace, event, meta);
    },
    warn(event, meta) {
      logVia("warn", namespace, event, meta);
    },
  };
}
