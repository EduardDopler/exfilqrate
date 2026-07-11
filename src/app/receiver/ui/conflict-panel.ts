// Competing-transfer conflict presentation (see arc42
// 05_building_block_view.adoc — Receiver Experience; UC-07). Shown only
// while `collection`'s state is `"conflict"`: explains that another
// transfer has appeared and offers the two meaningful choices — continue
// the current transfer (ignoring the foreign one) or switch to it (setting
// current progress aside). Logic lives in `../collection.ts`; this module
// is presentation only. @see US-037

import { logDisplayedError } from "../../ui/error-log";
import type { TransferCollection } from "../collection";

/**
 * Renders the competing-transfer conflict prompt into `container`,
 * replacing any prior content. Hidden whenever `collection`'s state is not
 * `"conflict"`. @see US-037
 */
export function renderConflictPrompt(
  container: HTMLElement,
  collection: TransferCollection,
): void {
  container.replaceChildren();
  container.classList.add("conflict-prompt");
  container.setAttribute("role", "alertdialog");
  container.setAttribute("aria-label", "Competing transfer");
  container.hidden = true;

  const message = document.createElement("p");
  message.className = "conflict-prompt__message";

  const continueButton = document.createElement("button");
  continueButton.type = "button";
  continueButton.textContent = "Continue current transfer";
  continueButton.addEventListener("click", () => {
    collection.resolveConflict("continue");
  });

  const switchButton = document.createElement("button");
  switchButton.type = "button";
  switchButton.textContent = "Switch to new transfer";
  switchButton.addEventListener("click", () => {
    collection.resolveConflict("switch");
  });

  container.append(message, continueButton, switchButton);

  const render = (): void => {
    const state = collection.getState();
    container.hidden = state.status !== "conflict";
    if (state.status !== "conflict") {
      return;
    }
    const kind = state.foreignHeader.pt === "text" ? "text" : "file";
    message.textContent = `ERR_COMPETING_TRANSFER: Another visual transfer (${kind}) is in the camera view. Keep receiving the current transfer, or switch to the new one?`;
    logDisplayedError(message.textContent);
  };

  render();
  collection.subscribe(render);
}
