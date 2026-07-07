import { getAppName } from "./core/app-info";

const root = document.querySelector<HTMLDivElement>("#app");

if (root) {
  const heading = document.createElement("h1");
  heading.textContent = getAppName();
  root.append(heading);
}
