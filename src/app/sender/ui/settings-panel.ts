// Sender settings panel presentation (see arc42 05_building_block_view.adoc —
// Sender Experience; 04_solution_strategy.adoc — Presets and Manual Control
// Hierarchy). Shows presets first, with Aggressive marked demanding, and a
// "Manual" toggle that reveals manual/advanced settings (US-023). Logic lives
// in `../settings.ts`; this module is presentation only. @see US-022, US-023

import {
  DensityTooLowError,
  type EccLevel,
  type PresetName,
  type SenderSettingsCoordinator,
} from "../settings";
import { logDisplayedError } from "../../ui/error-log";

const PRESET_NAMES: PresetName[] = [
  "Reliable",
  "Balanced",
  "Fast",
  "Aggressive",
];
const ECC_LEVELS: EccLevel[] = ["L", "M", "Q", "H"];

/**
 * Renders the settings panel into `container`: preset buttons first, with
 * Aggressive marked demanding, and a Manual toggle that reveals manual basic
 * settings (barcode format, frame rate) plus an Advanced toggle for ECC
 * level, density, header interval, redundancy target, and a derived,
 * read-only chunk size (US-057).
 * @see US-022, US-023
 */
export function renderSettingsPanel(
  container: HTMLElement,
  settings: SenderSettingsCoordinator,
): HTMLElement {
  container.classList.add("settings-panel");

  const presetGroup = document.createElement("div");
  presetGroup.className = "settings-panel__presets";
  container.append(presetGroup);

  const presetButtons = new Map<PresetName, HTMLButtonElement>();
  for (const preset of PRESET_NAMES) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = preset;
    if (preset === "Aggressive") {
      const badge = document.createElement("span");
      badge.className = "settings-panel__demanding-badge";
      badge.textContent = " (demanding)";
      button.append(badge);
    }
    button.addEventListener("click", () => settings.selectPreset(preset));
    presetButtons.set(preset, button);
    presetGroup.append(button);
  }

  const manualToggle = document.createElement("button");
  manualToggle.type = "button";
  manualToggle.className = "settings-panel__toggle";
  manualToggle.textContent = "Manual";
  manualToggle.setAttribute("aria-expanded", "false");
  container.append(manualToggle);

  const manualPanel = document.createElement("div");
  manualPanel.className = "settings-panel__manual";
  manualPanel.hidden = true;
  container.append(manualPanel);

  manualToggle.addEventListener("click", () => {
    manualPanel.hidden = !manualPanel.hidden;
    manualToggle.setAttribute("aria-expanded", String(!manualPanel.hidden));
  });

  renderManualBasicSettings(manualPanel, settings);
  renderAdvancedSettings(manualPanel, settings);

  const render = (): void => {
    const active = settings.getState().preset;
    for (const [preset, button] of presetButtons) {
      button.setAttribute("aria-pressed", String(preset === active));
    }
  };

  render();
  settings.subscribe(render);

  return manualPanel;
}

/**
 * Renders barcode format and frame rate — the manual basic settings that are
 * visible as soon as the Manual panel opens. QR is selectable; JAB is shown
 * as a disabled-but-focusable future format with an explanation, per US-027.
 * @see US-023, US-027
 */
function renderManualBasicSettings(
  container: HTMLElement,
  settings: SenderSettingsCoordinator,
): void {
  const fieldset = document.createElement("fieldset");
  fieldset.className = "settings-panel__manual-basic";

  const legend = document.createElement("legend");
  legend.textContent = "Manual settings";
  fieldset.append(legend);

  const formatGroup = document.createElement("div");
  formatGroup.className = "settings-panel__format";
  formatGroup.setAttribute("role", "group");
  formatGroup.setAttribute("aria-label", "Barcode format");
  fieldset.append(formatGroup);

  const qrButton = document.createElement("button");
  qrButton.type = "button";
  qrButton.textContent = "QR";
  formatGroup.append(qrButton);

  const jabExplanation = "JAB will arrive in a later version.";
  const jabButton = document.createElement("button");
  jabButton.type = "button";
  jabButton.textContent = "JAB";
  jabButton.title = jabExplanation;
  jabButton.setAttribute("aria-disabled", "true");
  jabButton.id = "settings-panel-jab-format";
  const jabDescriptionId = "settings-panel-jab-format-description";
  jabButton.setAttribute("aria-describedby", jabDescriptionId);
  formatGroup.append(jabButton);

  const jabDescription = document.createElement("span");
  jabDescription.id = jabDescriptionId;
  jabDescription.className = "settings-panel__jab-description";
  jabDescription.textContent = jabExplanation;
  formatGroup.append(jabDescription);

  const formatStatus = document.createElement("p");
  formatStatus.className = "settings-panel__format-status";
  formatStatus.setAttribute("role", "alert");
  fieldset.append(formatStatus);

  qrButton.addEventListener("click", () => {
    settings.setField("barcodeFormat", "QR");
    formatStatus.textContent = "";
  });
  jabButton.addEventListener("click", () => {
    try {
      settings.setField("barcodeFormat", "JAB");
    } catch (error) {
      if (error instanceof Error && "code" in error) {
        formatStatus.textContent = `${(error as { code: string }).code}: ${jabExplanation}`;
        logDisplayedError(formatStatus.textContent);
        return;
      }
      throw error;
    }
  });

  const frameRateLabel = document.createElement("label");
  frameRateLabel.textContent = "Frame rate (fps)";
  const frameRateInput = document.createElement("input");
  frameRateInput.type = "number";
  frameRateInput.min = "0";
  frameRateInput.setAttribute("aria-label", "Frame rate (fps)");
  frameRateLabel.append(frameRateInput);
  fieldset.append(frameRateLabel);

  frameRateInput.addEventListener("change", () => {
    const value = Number(frameRateInput.value);
    if (Number.isFinite(value)) {
      settings.setField("frameRate", value);
    }
  });

  container.append(fieldset);

  const render = (): void => {
    const state = settings.getState();
    qrButton.setAttribute("aria-pressed", String(state.barcodeFormat === "QR"));
    frameRateInput.value = String(state.frameRate);
  };
  render();
  settings.subscribe(render);
}

/**
 * Renders ECC level, density level, header repeat interval, redundancy
 * target, and a derived, read-only chunk size behind an "Advanced" toggle,
 * hidden by default. Chunk size is not editable here (US-057) — see
 * `deriveChunkSize`'s doc comment in `../settings.ts` for why.
 * @see US-023, US-057
 */
function renderAdvancedSettings(
  container: HTMLElement,
  settings: SenderSettingsCoordinator,
): void {
  const advancedToggle = document.createElement("button");
  advancedToggle.type = "button";
  advancedToggle.className = "settings-panel__toggle";
  advancedToggle.textContent = "Advanced";
  advancedToggle.setAttribute("aria-expanded", "false");
  container.append(advancedToggle);

  const fieldset = document.createElement("fieldset");
  fieldset.className = "settings-panel__advanced";
  fieldset.hidden = true;
  const legend = document.createElement("legend");
  legend.textContent = "Advanced settings";
  fieldset.append(legend);
  container.append(fieldset);

  advancedToggle.addEventListener("click", () => {
    fieldset.hidden = !fieldset.hidden;
    advancedToggle.setAttribute("aria-expanded", String(!fieldset.hidden));
  });

  const eccLabel = document.createElement("span");
  eccLabel.className = "settings-panel__ecc-label";
  eccLabel.textContent = "ECC level";
  fieldset.append(eccLabel);

  const eccGroup = document.createElement("div");
  eccGroup.className = "settings-panel__ecc";
  eccGroup.setAttribute("role", "group");
  eccGroup.setAttribute("aria-label", "ECC level");
  fieldset.append(eccGroup);

  const eccButtons = new Map<EccLevel, HTMLButtonElement>();
  for (const level of ECC_LEVELS) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = level;
    eccButtons.set(level, button);
    eccGroup.append(button);
  }

  const densityLabel = document.createElement("label");
  densityLabel.textContent = "Density level (QR version)";
  const densityInput = document.createElement("input");
  densityInput.type = "number";
  densityInput.min = "1";
  densityInput.max = "40";
  densityInput.setAttribute("aria-label", "Density level (QR version)");
  densityLabel.append(densityInput);
  fieldset.append(densityLabel);

  const densityStatus = document.createElement("p");
  densityStatus.className = "settings-panel__density-status";
  densityStatus.setAttribute("role", "alert");
  fieldset.append(densityStatus);

  for (const [level, button] of eccButtons) {
    button.addEventListener("click", () => {
      try {
        settings.setField("eccLevel", level);
        densityStatus.textContent = "";
      } catch (error) {
        if (error instanceof DensityTooLowError) {
          densityStatus.textContent = `${error.code}: ${error.message}`;
          logDisplayedError(densityStatus.textContent);
          return;
        }
        throw error;
      }
    });
  }

  densityInput.addEventListener("change", () => {
    const value = Number(densityInput.value);
    if (!Number.isFinite(value)) {
      return;
    }
    try {
      settings.setField("densityLevel", value);
      densityStatus.textContent = "";
    } catch (error) {
      if (error instanceof DensityTooLowError) {
        densityStatus.textContent = `${error.code}: ${error.message}`;
        logDisplayedError(densityStatus.textContent);
        densityInput.value = String(settings.getState().densityLevel);
        return;
      }
      throw error;
    }
  });

  const headerIntervalLabel = document.createElement("label");
  headerIntervalLabel.textContent = "Header repeat interval";
  const headerIntervalInput = document.createElement("input");
  headerIntervalInput.type = "number";
  headerIntervalInput.min = "1";
  headerIntervalInput.setAttribute("aria-label", "Header repeat interval");
  headerIntervalLabel.append(headerIntervalInput);
  fieldset.append(headerIntervalLabel);
  headerIntervalInput.addEventListener("change", () => {
    const value = Number(headerIntervalInput.value);
    if (Number.isFinite(value)) {
      settings.setField("headerRepeatInterval", value);
    }
  });

  const redundancyLabel = document.createElement("label");
  redundancyLabel.textContent = "Redundancy target";
  const redundancyInput = document.createElement("input");
  redundancyInput.type = "number";
  redundancyInput.min = "0";
  redundancyInput.max = "1";
  redundancyInput.step = "0.01";
  redundancyInput.setAttribute("aria-label", "Redundancy target");
  redundancyLabel.append(redundancyInput);
  fieldset.append(redundancyLabel);
  redundancyInput.addEventListener("change", () => {
    const value = Number(redundancyInput.value);
    if (Number.isFinite(value)) {
      settings.setField("redundancyTarget", value);
    }
  });

  // Chunk size is derived from density + ECC, not an independent setting
  // (US-057): under a fixed density/ECC, under-filling a QR code buys no
  // extra reliability and just wastes capacity as inert padding, so there is
  // nothing useful for a sender to tune here directly. Shown read-only via
  // an `<output>` so it stays associated with its label for assistive tech,
  // and updates automatically whenever density or ECC change below.
  const chunkSizeLabel = document.createElement("label");
  chunkSizeLabel.textContent = "Chunk size (bytes)";
  const chunkSizeOutput = document.createElement("output");
  chunkSizeOutput.setAttribute("aria-label", "Chunk size (bytes)");
  chunkSizeLabel.append(chunkSizeOutput);
  fieldset.append(chunkSizeLabel);

  const render = (): void => {
    const state = settings.getState();
    for (const [level, button] of eccButtons) {
      button.setAttribute("aria-pressed", String(level === state.eccLevel));
    }
    densityInput.value = String(state.densityLevel);
    headerIntervalInput.value = String(state.headerRepeatInterval);
    redundancyInput.value = String(state.redundancyTarget);
    chunkSizeOutput.value = String(state.chunkSize);
  };
  render();
  settings.subscribe(render);
}
