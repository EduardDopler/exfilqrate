// Sender settings panel presentation (see arc42 05_building_block_view.adoc —
// Sender Experience; 04_solution_strategy.adoc — Presets and Manual Control
// Hierarchy). Shows presets first, with Maximum marked demanding, and a
// "Manual" toggle that reveals manual/advanced settings (US-023). Logic lives
// in `../settings.ts`; this module is presentation only. @see US-022, US-023

import type {
  EccLevel,
  PresetName,
  SenderSettingsCoordinator,
} from "../settings";

const PRESET_NAMES: PresetName[] = ["Reliable", "Balanced", "Fast", "Maximum"];
const ECC_LEVELS: EccLevel[] = ["L", "M", "Q", "H"];

/**
 * Renders the settings panel into `container`: preset buttons first, with
 * Maximum marked demanding, and a Manual toggle that reveals manual basic
 * settings (barcode format, frame rate) plus an Advanced toggle for ECC
 * level, density, header interval, redundancy target, and chunk size.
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
    if (preset === "Maximum") {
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
 * visible as soon as the Manual panel opens. @see US-023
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

  const formatLabel = document.createElement("label");
  formatLabel.textContent = "Barcode format";
  const formatSelect = document.createElement("select");
  formatSelect.setAttribute("aria-label", "Barcode format");
  const qrOption = document.createElement("option");
  qrOption.value = "QR";
  qrOption.textContent = "QR";
  formatSelect.append(qrOption);
  formatLabel.append(formatSelect);
  fieldset.append(formatLabel);

  formatSelect.addEventListener("change", () => {
    settings.setField(
      "barcodeFormat",
      formatSelect.value as ReturnType<
        SenderSettingsCoordinator["getState"]
      >["barcodeFormat"],
    );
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
    formatSelect.value = state.barcodeFormat;
    frameRateInput.value = String(state.frameRate);
  };
  render();
  settings.subscribe(render);
}

/**
 * Renders ECC level, density level, header repeat interval, redundancy
 * target, and chunk size behind an "Advanced" toggle, hidden by default.
 * @see US-023
 */
function renderAdvancedSettings(
  container: HTMLElement,
  settings: SenderSettingsCoordinator,
): void {
  const advancedToggle = document.createElement("button");
  advancedToggle.type = "button";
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

  const eccLabel = document.createElement("label");
  eccLabel.textContent = "ECC level";
  const eccSelect = document.createElement("select");
  eccSelect.setAttribute("aria-label", "ECC level");
  for (const level of ECC_LEVELS) {
    const option = document.createElement("option");
    option.value = level;
    option.textContent = level;
    eccSelect.append(option);
  }
  eccLabel.append(eccSelect);
  fieldset.append(eccLabel);
  eccSelect.addEventListener("change", () => {
    settings.setField("eccLevel", eccSelect.value as EccLevel);
  });

  const densityLabel = document.createElement("label");
  densityLabel.textContent = "Density level (QR version)";
  const densityInput = document.createElement("input");
  densityInput.type = "number";
  densityInput.min = "1";
  densityInput.max = "40";
  densityInput.setAttribute("aria-label", "Density level (QR version)");
  densityLabel.append(densityInput);
  fieldset.append(densityLabel);
  densityInput.addEventListener("change", () => {
    const value = Number(densityInput.value);
    if (Number.isFinite(value)) {
      settings.setField("densityLevel", value);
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

  const chunkSizeLabel = document.createElement("label");
  chunkSizeLabel.textContent = "Chunk size (bytes)";
  const chunkSizeInput = document.createElement("input");
  chunkSizeInput.type = "number";
  chunkSizeInput.min = "1";
  chunkSizeInput.setAttribute("aria-label", "Chunk size (bytes)");
  chunkSizeLabel.append(chunkSizeInput);
  fieldset.append(chunkSizeLabel);
  chunkSizeInput.addEventListener("change", () => {
    const value = Number(chunkSizeInput.value);
    if (Number.isFinite(value)) {
      settings.setField("chunkSize", value);
    }
  });

  const render = (): void => {
    const state = settings.getState();
    eccSelect.value = state.eccLevel;
    densityInput.value = String(state.densityLevel);
    headerIntervalInput.value = String(state.headerRepeatInterval);
    redundancyInput.value = String(state.redundancyTarget);
    chunkSizeInput.value = String(state.chunkSize);
  };
  render();
  settings.subscribe(render);
}
