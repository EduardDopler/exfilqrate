// Shared UI shell (see arc42 05_building_block_view.adoc — UI Rendering Core).
// Mode-agnostic layout, the Sender/Receiver mode selection, and common
// components reused by both flows. Mode-specific screens live under
// `../sender/` and `../receiver/`. Implemented starting with US-006.
import type { UpdateCoordinator } from "../core/pwa";
import { shouldOfferUpdate } from "../core/pwa";
import type { AppState, OperationMode } from "../core/state";

export { renderDiagnostics } from "./diagnostics-panel";
export { logDisplayedError } from "./error-log";

const MODE_LABELS: Record<OperationMode, string> = {
  sender: "Sender",
  receiver: "Receiver",
};

// Small, static, hand-authored SVG glyphs (never user data — safe to set via
// `innerHTML`) so mode selection favors a visual cue over text alone (PRD
// "favour visuals over technical text"). `aria-hidden` keeps them out of
// each button's accessible name, which stays exactly "Sender"/"Receiver"
// for existing `getByRole` locators. @see US-068
const MODE_ICONS: Record<OperationMode, string> = {
  sender:
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 12h13M12 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  receiver:
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 12H7M12 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

/**
 * Renders the Sender/Receiver mode toggle into `container` and keeps it in
 * sync with `appState`. Mode switching stays available until a transfer is
 * active, per US-006.
 */
export function renderModeSelector(
  container: HTMLElement,
  appState: AppState,
): void {
  container.classList.add("mode-selector");
  const buttons = new Map<OperationMode, HTMLButtonElement>();

  for (const mode of Object.keys(MODE_LABELS) as OperationMode[]) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `mode-selector__button mode-selector__button--${mode}`;

    const icon = document.createElement("span");
    icon.className = "mode-selector__icon";
    icon.innerHTML = MODE_ICONS[mode];

    const label = document.createElement("span");
    label.className = "mode-selector__label";
    label.textContent = MODE_LABELS[mode];

    button.append(icon, label);
    button.addEventListener("click", () => appState.selectMode(mode));
    buttons.set(mode, button);
    container.append(button);
  }

  const render = (snapshot: ReturnType<AppState["getState"]>): void => {
    for (const [mode, button] of buttons) {
      const isSelected = snapshot.mode === mode;
      button.setAttribute("aria-pressed", String(isSelected));
      button.classList.toggle("selected", isSelected);
      button.disabled = snapshot.transferActive;
    }
  };

  render(appState.getState());
  appState.subscribe(render);
}

/**
 * Renders a "New Transfer" button into `container` that clears the current
 * payload and transfer state, returning the app to a ready-to-start state.
 * Disabled whenever there is nothing to clear. @see US-009
 */
export function renderNewTransferAction(
  container: HTMLElement,
  appState: AppState,
): void {
  container.classList.add("new-transfer-action");
  const button = document.createElement("button");
  button.type = "button";
  button.className = "new-transfer-action__button";
  button.textContent = "New Transfer";
  button.addEventListener("click", () => appState.reset());
  container.append(button);

  const render = (snapshot: ReturnType<AppState["getState"]>): void => {
    const hasStateToClear = snapshot.mode !== null || snapshot.transferActive;
    button.disabled = !hasStateToClear;
  };

  render(appState.getState());
  appState.subscribe(render);
}

/**
 * Renders a non-blocking "Update available" action into `container`. Hidden
 * until a newer app version has finished downloading, and hidden again
 * whenever a transfer is active, so an update is never offered — let alone
 * applied — in a way that could interrupt one. @see US-010
 */
export function renderUpdateAction(
  container: HTMLElement,
  appState: AppState,
  updateCoordinator: UpdateCoordinator,
): void {
  container.classList.add("update-action");
  const button = document.createElement("button");
  button.type = "button";
  button.className = "update-action__button";
  button.textContent = "Update available — reload";
  button.addEventListener("click", () => {
    if (!appState.getState().transferActive) {
      updateCoordinator.apply();
    }
  });
  container.append(button);

  const render = (): void => {
    button.hidden = !shouldOfferUpdate(
      appState.getState().transferActive,
      updateCoordinator.getState().available,
    );
  };

  render();
  appState.subscribe(render);
  updateCoordinator.subscribe(render);
}
