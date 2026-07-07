// Sender settings panel presentation (see arc42 05_building_block_view.adoc —
// Sender Experience; 04_solution_strategy.adoc — Presets and Manual Control
// Hierarchy). Shows presets first, with Maximum marked demanding, and a
// "Manual" toggle that reveals manual/advanced settings (US-023). Logic lives
// in `../settings.ts`; this module is presentation only. @see US-022

import type { PresetName, SenderSettingsCoordinator } from "../settings";

const PRESET_NAMES: PresetName[] = ["Reliable", "Balanced", "Fast", "Maximum"];

/**
 * Renders the settings panel into `container`: preset buttons first, with
 * Maximum marked demanding, and a Manual toggle that reveals the manual panel
 * (populated by US-023) only once requested. @see US-022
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
