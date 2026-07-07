// Sender payload input presentation (see arc42 05_building_block_view.adoc —
// Sender Experience). Renders the Text/File payload input and reads the current
// entry into an exact-bytes payload. Logic lives in `../payload.ts`; this module
// is presentation only. @see US-019, US-020

import { createFilePayload, createTextPayload, type Payload } from "../payload";

type PayloadKind = "text" | "file";

export interface PayloadInput {
  /** The root element to mount into the sender screen. */
  readonly element: HTMLElement;
  /**
   * Reads the current entry into a {@link Payload}. Throws `EmptyPayloadError`
   * when nothing has been entered or selected. @see US-019, US-020
   */
  readPayload(): Promise<Payload>;
}

/**
 * Builds the payload input component: a Text/File toggle, a text entry area,
 * and a single-file picker. Only the active mode's input is read; switching
 * modes does not clear the other input, but it is ignored while inactive.
 * @see US-019, US-020
 */
export function createPayloadInput(): PayloadInput {
  const element = document.createElement("div");
  element.className = "payload-input";

  let kind: PayloadKind = "text";

  const textOption = document.createElement("button");
  textOption.type = "button";
  textOption.textContent = "Text";
  const fileOption = document.createElement("button");
  fileOption.type = "button";
  fileOption.textContent = "File";
  const toggle = document.createElement("div");
  toggle.className = "payload-input__toggle";
  toggle.append(textOption, fileOption);
  element.append(toggle);

  const label = document.createElement("label");
  label.className = "payload-input__text-label";
  label.textContent = "Text to send";

  const textarea = document.createElement("textarea");
  textarea.className = "payload-input__text";
  textarea.setAttribute("aria-label", "Text to send");
  // Preserve exactly what the user types: no autocorrect, no smart substitutions.
  textarea.autocapitalize = "off";
  textarea.spellcheck = false;
  label.append(textarea);
  element.append(label);

  const fileLabel = document.createElement("label");
  fileLabel.className = "payload-input__file-label";
  fileLabel.textContent = "File to send";

  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.className = "payload-input__file";
  fileInput.setAttribute("aria-label", "File to send");
  // Exactly one payload per transfer: no multi-file or folder selection.
  fileLabel.append(fileInput);
  element.append(fileLabel);

  const syncVisibility = (): void => {
    label.hidden = kind !== "text";
    fileLabel.hidden = kind !== "file";
    textOption.setAttribute("aria-pressed", String(kind === "text"));
    fileOption.setAttribute("aria-pressed", String(kind === "file"));
  };
  textOption.addEventListener("click", () => {
    kind = "text";
    syncVisibility();
  });
  fileOption.addEventListener("click", () => {
    kind = "file";
    syncVisibility();
  });
  syncVisibility();

  return {
    element,
    async readPayload() {
      if (kind === "file") {
        return createFilePayload(fileInput.files?.item(0) ?? null);
      }
      return createTextPayload(textarea.value);
    },
  };
}
