// Light/dark theming (see arc42 05_building_block_view.adoc — UI Rendering
// Core; PRD _Visual Design and Theming_). The app must always default to
// the system color-scheme preference, with an optional user override that
// pins the opposite scheme — never a three-way system/light/dark choice,
// per the `modern-web-guidance` skill's UX guidance ("two of the three
// options always produce the same visual result, violating the principle
// of feedback"). The override is persisted so it survives a reload; the
// system preference itself is watched live so an unpinned choice keeps
// tracking OS changes without a reload. @see US-067

/**
 * `null` means "follow the system preference." A pinned value always means
 * exactly that scheme, regardless of what the system preference does
 * afterwards (the modern-web-guidance "the site should remain dark" rule).
 */
export type ColorSchemeOverride = "light" | "dark" | null;

export interface ThemeState {
  readonly override: ColorSchemeOverride;
  readonly systemPrefersDark: boolean;
}

export type ThemeListener = (state: ThemeState) => void;

export interface ThemeController {
  /** Returns the current, immutable state snapshot. */
  getState(): ThemeState;
  /** Registers a listener called after every state change. Returns an unsubscribe function. */
  subscribe(listener: ThemeListener): () => void;
  /** The scheme actually in effect right now: the override if pinned, else the system preference. */
  effectiveScheme(): "light" | "dark";
  /**
   * Toggles between "follow system" and a pinned override. Pinning always
   * captures the opposite of the *current* effective scheme — never a
   * fixed light/dark choice — so the control's meaning ("give me the
   * other one") stays intuitive regardless of which scheme is active when
   * pressed.
   */
  toggle(): void;
}

/** localStorage key for the persisted override. Shared with the
 * flash-of-unstyled-content-prevention inline script in `index.html`,
 * which must read the exact same key before this module ever runs. */
export const COLOR_SCHEME_STORAGE_KEY = "exfilqrate:color-scheme";

/**
 * Resolves the scheme actually in effect for a given override/system-
 * preference pair. Pure — the only part of this module worth unit-testing
 * without a browser (Vitest logic-only, per AGENTS.md); the controller
 * itself is DOM/`localStorage`/`matchMedia`-dependent and is covered by
 * Playwright instead, same convention as `core/pwa`/`core/media`. @see
 * US-067
 */
export function computeEffectiveScheme(
  override: ColorSchemeOverride,
  systemPrefersDark: boolean,
): "light" | "dark" {
  if (override !== null) {
    return override;
  }
  return systemPrefersDark ? "dark" : "light";
}

/**
 * Computes the next override for a toggle press: clears a pinned override
 * back to "follow system," or pins the opposite of the current effective
 * scheme when nothing is pinned yet. Pure, same reason as
 * {@link computeEffectiveScheme}. @see US-067
 */
export function toggleOverride(
  override: ColorSchemeOverride,
  systemPrefersDark: boolean,
): ColorSchemeOverride {
  if (override !== null) {
    return null;
  }
  return systemPrefersDark ? "light" : "dark";
}

function readStoredOverride(): ColorSchemeOverride {
  try {
    const stored = localStorage.getItem(COLOR_SCHEME_STORAGE_KEY);
    return stored === "light" || stored === "dark" ? stored : null;
  } catch {
    // Storage unavailable (private browsing, disabled) — behave as if
    // nothing were pinned; the toggle still works for the current session.
    return null;
  }
}

function persistOverride(override: ColorSchemeOverride): void {
  try {
    if (override === null) {
      localStorage.removeItem(COLOR_SCHEME_STORAGE_KEY);
    } else {
      localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, override);
    }
  } catch {
    // Same as above: the override just will not survive a reload.
  }
}

/**
 * Reflects `state` onto the document's `<meta name="color-scheme">` tag —
 * the mechanism `modern-web-guidance` recommends for a JS-driven override,
 * since it changes what every `light-dark()` token resolves to across the
 * whole page without needing an `<html>` class or duplicated CSS blocks.
 * `content="light dark"` (the unpinned default) lets the browser keep
 * following the system preference on its own.
 */
function applyToDocument(state: ThemeState): void {
  const meta = document.querySelector('meta[name="color-scheme"]');
  meta?.setAttribute(
    "content",
    state.override === null ? "light dark" : state.override,
  );
}

/**
 * Creates the theme controller: tracks the system preference live (via
 * `matchMedia`, re-notifying subscribers on every OS-level change) and the
 * user's optional pinned override (persisted in `localStorage`). Applies
 * itself to the document immediately on creation, matching this
 * codebase's other `core/` DOM-wiring modules. @see US-067
 */
export function createThemeController(): ThemeController {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  let state: ThemeState = {
    override: readStoredOverride(),
    systemPrefersDark: media.matches,
  };
  const listeners = new Set<ThemeListener>();

  const notify = (): void => {
    applyToDocument(state);
    for (const listener of listeners) {
      listener(state);
    }
  };

  media.addEventListener("change", (event) => {
    state = { ...state, systemPrefersDark: event.matches };
    notify();
  });

  applyToDocument(state);

  return {
    getState() {
      return state;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    effectiveScheme() {
      return computeEffectiveScheme(state.override, state.systemPrefersDark);
    },
    toggle() {
      const nextOverride = toggleOverride(
        state.override,
        state.systemPrefersDark,
      );
      state = { ...state, override: nextOverride };
      persistOverride(nextOverride);
      notify();
    },
  };
}
