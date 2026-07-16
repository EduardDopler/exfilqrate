// Sender payload input presentation (see arc42 05_building_block_view.adoc —
// Sender Experience). Renders the Text/File payload input and reads the current
// entry into an exact-bytes payload. Also shows a small image thumbnail next
// to the file picker as soon as an image file is selected (US-028) — this
// row has idle space regardless of viewport width, and unlike the summary
// card below (`summary-panel.ts`), it only ever redraws on a real
// file-selection change, never on an unrelated settings change. Logic lives
// in `../payload.ts`; this module is presentation only. @see US-019, US-020

import { isImageMimeType } from "../../core/io";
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
  /**
   * Clears both the text entry and the file selection, and reports the
   * cleared (empty) state to `onChange`, so a fresh transfer never carries
   * over the previous one's payload. @see US-062
   */
  clear(): void;
}

export interface PayloadInputOptions {
  /**
   * Called on every text/file change and on toggling between them, with the
   * current entry's {@link Payload} or `undefined` when there is nothing to
   * build one from (empty text, no file selected, or a build failure).
   * Never throws — unlike `readPayload()`, this is a live, non-blocking
   * signal for a preview (US-060), not the transfer-start read. @see US-060
   */
  onChange?: (payload: Payload | undefined) => void;
}

/**
 * Builds the payload input component: a Text/File toggle, a text entry area,
 * and a single-file picker. Only the active mode's input is read; switching
 * modes does not clear the other input, but it is ignored while inactive.
 * @see US-019, US-020
 */
export function createPayloadInput(
  options: PayloadInputOptions = {},
): PayloadInput {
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

  const fileThumbnail = document.createElement("img");
  fileThumbnail.className = "payload-input__thumbnail";
  fileThumbnail.alt = "Preview of the selected image";
  fileThumbnail.hidden = true;

  const fileRow = document.createElement("div");
  fileRow.className = "payload-input__file-row";
  // Exactly one payload per transfer: no multi-file or folder selection.
  fileRow.append(fileInput, fileThumbnail);
  fileLabel.append(fileRow);
  element.append(fileLabel);

  /**
   * Shows or hides the thumbnail preview for `file`, building a fresh
   * object URL only for image files and revoking it once the image has
   * finished loading (the bytes are already decoded into it by then, so
   * the URL is no longer needed). @see US-028
   */
  const updateThumbnail = (file: File | null): void => {
    if (!file || !isImageMimeType(file.type)) {
      fileThumbnail.hidden = true;
      fileThumbnail.removeAttribute("src");
      return;
    }
    const url = URL.createObjectURL(file);
    fileThumbnail.addEventListener("load", () => URL.revokeObjectURL(url), {
      once: true,
    });
    fileThumbnail.src = url;
    fileThumbnail.hidden = false;
  };

  const syncVisibility = (): void => {
    label.hidden = kind !== "text";
    fileLabel.hidden = kind !== "file";
    textOption.setAttribute("aria-pressed", String(kind === "text"));
    fileOption.setAttribute("aria-pressed", String(kind === "file"));
  };

  /**
   * Reports the active mode's current entry to `onChange`, or `undefined`
   * when it cannot yield a payload (empty text, no file selected, or a
   * build failure). Never rejects/throws itself. @see US-060
   */
  const notifyChange = (): void => {
    if (!options.onChange) {
      return;
    }
    if (kind === "file") {
      const file = fileInput.files?.item(0) ?? null;
      if (!file) {
        options.onChange(undefined);
        return;
      }
      void createFilePayload(file)
        .then((payload) => options.onChange?.(payload))
        .catch(() => options.onChange?.(undefined));
      return;
    }
    if (textarea.value === "") {
      options.onChange(undefined);
      return;
    }
    try {
      options.onChange(createTextPayload(textarea.value));
    } catch {
      options.onChange(undefined);
    }
  };

  textOption.addEventListener("click", () => {
    kind = "text";
    syncVisibility();
    notifyChange();
  });
  fileOption.addEventListener("click", () => {
    kind = "file";
    syncVisibility();
    notifyChange();
  });
  syncVisibility();

  textarea.addEventListener("input", notifyChange);
  fileInput.addEventListener("change", () => {
    updateThumbnail(fileInput.files?.item(0) ?? null);
    notifyChange();
  });

  return {
    element,
    async readPayload() {
      if (kind === "file") {
        return createFilePayload(fileInput.files?.item(0) ?? null);
      }
      return createTextPayload(textarea.value);
    },
    clear() {
      textarea.value = "";
      fileInput.value = "";
      updateThumbnail(null);
      notifyChange();
    },
  };
}
