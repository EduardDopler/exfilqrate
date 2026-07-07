import { getAppName } from "./core/app-info";
import { createUpdateCoordinator, registerServiceWorker } from "./core/pwa";
import { createAppState } from "./core/state";
import { renderSenderScreen } from "./sender";
import {
  renderModeSelector,
  renderNewTransferAction,
  renderUpdateAction,
} from "./ui";

const updateCoordinator = createUpdateCoordinator();
void registerServiceWorker({
  onUpdateAvailable: (applyUpdate) =>
    updateCoordinator.markAvailable(applyUpdate),
});

const root = document.querySelector<HTMLDivElement>("#app");

if (root) {
  const heading = document.createElement("h1");
  heading.textContent = getAppName();
  root.append(heading);

  const appState = createAppState();
  const modeSelector = document.createElement("div");
  root.append(modeSelector);
  renderModeSelector(modeSelector, appState);

  const newTransferAction = document.createElement("div");
  root.append(newTransferAction);
  renderNewTransferAction(newTransferAction, appState);

  const updateAction = document.createElement("div");
  root.append(updateAction);
  renderUpdateAction(updateAction, appState, updateCoordinator);

  const senderScreen = document.createElement("section");
  senderScreen.setAttribute("aria-label", "Sender");
  root.append(senderScreen);
  renderSenderScreen(senderScreen);

  const syncSenderVisibility = (
    snapshot: ReturnType<typeof appState.getState>,
  ): void => {
    senderScreen.hidden = snapshot.mode !== "sender";
  };
  syncSenderVisibility(appState.getState());
  appState.subscribe(syncSenderVisibility);
}
