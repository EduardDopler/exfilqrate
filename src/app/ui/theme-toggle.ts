// Theme toggle presentation (see arc42 05_building_block_view.adoc — UI
// Rendering Core). Mode-agnostic, always visible, alongside the mode
// selector and New Transfer action. Logic lives in `../core/theme`; this
// module is presentation only. @see US-067

import type { ThemeController } from "../core/theme";

/**
 * Renders a single toggle button into `container` that follows the
 * two-state pattern `modern-web-guidance` recommends: "follow system" or
 * "pinned to the opposite scheme," never a three-way system/light/dark
 * choice. The label always states what activating it will do next (e.g.
 * "Use dark theme"), not the current state, since the current state is
 * already visually obvious from the rendered theme itself. @see US-067
 */
export function renderThemeToggle(
  container: HTMLElement,
  theme: ThemeController,
): void {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "theme-toggle";
  container.append(button);

  const render = (): void => {
    const scheme = theme.effectiveScheme();
    const opposite = scheme === "dark" ? "light" : "dark";
    const pinned = theme.getState().override !== null;
    // The button's own text is already a complete, self-describing action
    // label ("Use dark theme" / "Switch to light theme") — no separate
    // `aria-label` is layered on top, since one would otherwise silently
    // replace this text as the accessible name instead of adding to it.
    button.textContent = pinned
      ? `Switch to ${opposite} theme`
      : `Use ${opposite} theme`;
    button.title = pinned
      ? `Theme is pinned to ${scheme}. Activate to follow the system setting again.`
      : `Theme is following the system setting (currently ${scheme}).`;
  };

  button.addEventListener("click", () => theme.toggle());
  render();
  theme.subscribe(render);
}
