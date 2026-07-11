import { getAppName } from "./core/app-info";
import { createLogger } from "./core/log";
import { createUpdateCoordinator, registerServiceWorker } from "./core/pwa";
import { createAppState } from "./core/state";
import { createThemeController } from "./core/theme";
import { renderReceiverScreen } from "./receiver";
import { renderSenderScreen } from "./sender";
import {
  renderDiagnostics,
  renderModeSelector,
  renderNewTransferAction,
  renderUpdateAction,
} from "./ui";
import { renderThemeToggle } from "./ui/theme-toggle";
import "./styles/tokens.css";
import "./styles/base.css";

// Announce the opt-in itself: a no-op unless debug logging is enabled (see
// `core/log`), so a developer who turned it on sees confirmation immediately
// rather than wondering whether the flag took effect.
createLogger("app").log("debug-logging-enabled");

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

  const themeController = createThemeController();
  const themeToggle = document.createElement("div");
  root.append(themeToggle);
  renderThemeToggle(themeToggle, themeController);

  const newTransferAction = document.createElement("div");
  root.append(newTransferAction);
  renderNewTransferAction(newTransferAction, appState);

  const updateAction = document.createElement("div");
  root.append(updateAction);
  renderUpdateAction(updateAction, appState, updateCoordinator);

  const diagnostics = document.createElement("div");
  root.append(diagnostics);
  renderDiagnostics(diagnostics);

  const senderScreen = document.createElement("section");
  senderScreen.setAttribute("aria-label", "Sender");
  root.append(senderScreen);
  renderSenderScreen(senderScreen, appState);

  const receiverScreen = document.createElement("section");
  receiverScreen.setAttribute("aria-label", "Receiver");
  root.append(receiverScreen);
  renderReceiverScreen(receiverScreen, appState);

  const syncSenderVisibility = (
    snapshot: ReturnType<typeof appState.getState>,
  ): void => {
    senderScreen.hidden = snapshot.mode !== "sender";
  };
  syncSenderVisibility(appState.getState());
  appState.subscribe(syncSenderVisibility);

  const syncReceiverVisibility = (
    snapshot: ReturnType<typeof appState.getState>,
  ): void => {
    receiverScreen.hidden = snapshot.mode !== "receiver";
  };
  syncReceiverVisibility(appState.getState());
  appState.subscribe(syncReceiverVisibility);
}
