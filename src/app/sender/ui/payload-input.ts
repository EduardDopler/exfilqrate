// Sender payload input presentation (see arc42 05_building_block_view.adoc —
// Sender Experience). Renders the Text/File payload input and reads the current
// entry into an exact-bytes payload. Logic lives in `../payload.ts`; this module
// is presentation only. @see US-019, US-020

import { createTextPayload, type Payload } from "../payload";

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
 * Builds the payload input component. For now it exposes a text entry area;
 * file selection is added by US-020. @see US-019
 */
export function createPayloadInput(): PayloadInput {
  const element = document.createElement("div");
  element.className = "payload-input";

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

  return {
    element,
    async readPayload() {
      return createTextPayload(textarea.value);
    },
  };
}
