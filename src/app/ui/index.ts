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

/**
 * Renders the Sender/Receiver mode toggle into `container` and keeps it in
 * sync with `appState`. Mode switching stays available until a transfer is
 * active, per US-006.
 */
export function renderModeSelector(
  container: HTMLElement,
  appState: AppState,
): void {
  const buttons = new Map<OperationMode, HTMLButtonElement>();

  for (const mode of Object.keys(MODE_LABELS) as OperationMode[]) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = MODE_LABELS[mode];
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
  const button = document.createElement("button");
  button.type = "button";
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
  const button = document.createElement("button");
  button.type = "button";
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
