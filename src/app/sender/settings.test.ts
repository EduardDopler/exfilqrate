import { describe, expect, it } from "vitest";

import { createSenderSettings, PRESET_PARAMETERS } from "./settings";

// US-022: Choose a sender preset.
describe("createSenderSettings", () => {
  it("defaults to the Balanced preset", () => {
    const settings = createSenderSettings();

    expect(settings.getState()).toEqual({
      preset: "Balanced",
      ...PRESET_PARAMETERS.Balanced,
    });
  });

  it.each(["Reliable", "Balanced", "Fast", "Maximum"] as const)(
    "applies the %s preset's full concrete parameter tuple",
    (preset) => {
      const settings = createSenderSettings();

      settings.selectPreset(preset);

      expect(settings.getState()).toEqual({
        preset,
        ...PRESET_PARAMETERS[preset],
      });
    },
  );

  it("notifies subscribers when a preset is selected", () => {
    const settings = createSenderSettings();
    const seen: string[] = [];
    settings.subscribe((state) => seen.push(state.preset));

    settings.selectPreset("Fast");

    expect(seen).toEqual(["Fast"]);
  });

  it("becomes Custom when a manual field deviates from the active preset", () => {
    const settings = createSenderSettings();

    settings.setField("frameRate", 3);

    expect(settings.getState().preset).toBe("Custom");
    expect(settings.getState().frameRate).toBe(3);
  });

  it("returns to the matching preset name when a field is set back to it", () => {
    const settings = createSenderSettings();
    settings.selectPreset("Reliable");

    settings.setField("frameRate", 3);
    expect(settings.getState().preset).toBe("Custom");

    settings.setField("frameRate", PRESET_PARAMETERS.Reliable.frameRate);
    expect(settings.getState().preset).toBe("Reliable");
  });
});
