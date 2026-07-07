import { getAppName } from "./core/app-info";
import { createAppState } from "./core/state";
import { renderModeSelector } from "./ui";

const root = document.querySelector<HTMLDivElement>("#app");

if (root) {
  const heading = document.createElement("h1");
  heading.textContent = getAppName();
  root.append(heading);

  const appState = createAppState();
  const modeSelector = document.createElement("div");
  root.append(modeSelector);
  renderModeSelector(modeSelector, appState);
}
