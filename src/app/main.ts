import { getAppName } from "./core/app-info";
import { registerServiceWorker } from "./core/pwa";
import { createAppState } from "./core/state";
import { renderModeSelector, renderNewTransferAction } from "./ui";

registerServiceWorker();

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
}
