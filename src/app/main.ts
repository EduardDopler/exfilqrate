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
import "./styles/motion.css";
import "./styles/shell.css";
import "./styles/sender.css";
import "./styles/receiver.css";
import "./styles/calibration.css";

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
  root.classList.add("app-shell");

  const header = document.createElement("header");
  header.className = "app-shell__header";
  root.append(header);

  const heading = document.createElement("h1");
  heading.className = "app-shell__heading";
  heading.textContent = getAppName();
  header.append(heading);

  const appState = createAppState();
  const modeSelector = document.createElement("div");
  header.append(modeSelector);
  renderModeSelector(modeSelector, appState);

  // Secondary actions (New Transfer, theme toggle, update prompt,
  // diagnostics) share one unobtrusive toolbar row so none of them
  // competes visually with mode selection, the shell's primary decision
  // (US-068's "secondary actions are unobtrusive" scenario).
  const toolbar = document.createElement("div");
  toolbar.className = "app-shell__toolbar";
  root.append(toolbar);

  const themeController = createThemeController();
  const themeToggle = document.createElement("div");
  toolbar.append(themeToggle);
  renderThemeToggle(themeToggle, themeController);

  const newTransferAction = document.createElement("div");
  toolbar.append(newTransferAction);
  renderNewTransferAction(newTransferAction, appState);

  const updateAction = document.createElement("div");
  toolbar.append(updateAction);
  renderUpdateAction(updateAction, appState, updateCoordinator);

  const diagnostics = document.createElement("div");
  toolbar.append(diagnostics);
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
