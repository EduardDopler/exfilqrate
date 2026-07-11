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

  // Everything but the footer lives in `<main>`, which grows to fill the
  // viewport (see `shell.css`) so the footer (theme toggle, diagnostics)
  // always sits at the very end of the page: pinned to the bottom of the
  // viewport when the page's content is short, and pushed below the fold
  // — revealed only by scrolling like any other content — once it isn't.
  const main = document.createElement("main");
  main.className = "app-shell__main";
  root.append(main);

  const header = document.createElement("header");
  header.className = "app-shell__header";
  main.append(header);

  const heading = document.createElement("h1");
  heading.className = "app-shell__heading";
  heading.textContent = getAppName();
  header.append(heading);

  const appState = createAppState();
  const modeSelector = document.createElement("div");
  header.append(modeSelector);
  renderModeSelector(modeSelector, appState);

  // New Transfer and the update prompt stay in the header's toolbar row —
  // both are transfer-relevant actions, unlike the theme toggle and
  // diagnostics below, which move to the footer.
  const toolbar = document.createElement("div");
  toolbar.className = "app-shell__toolbar";
  main.append(toolbar);

  const newTransferAction = document.createElement("div");
  toolbar.append(newTransferAction);
  renderNewTransferAction(newTransferAction, appState);

  const updateAction = document.createElement("div");
  toolbar.append(updateAction);
  renderUpdateAction(updateAction, appState, updateCoordinator);

  const senderScreen = document.createElement("section");
  senderScreen.setAttribute("aria-label", "Sender");
  main.append(senderScreen);
  renderSenderScreen(senderScreen, appState);

  const receiverScreen = document.createElement("section");
  receiverScreen.setAttribute("aria-label", "Receiver");
  main.append(receiverScreen);
  renderReceiverScreen(receiverScreen, appState);

  const footer = document.createElement("footer");
  footer.className = "app-shell__footer";
  root.append(footer);

  const themeController = createThemeController();
  const themeToggle = document.createElement("div");
  footer.append(themeToggle);
  renderThemeToggle(themeToggle, themeController);

  const diagnostics = document.createElement("div");
  footer.append(diagnostics);
  renderDiagnostics(diagnostics);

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
