import { describe, expect, it } from "vitest";

import {
  createSenderSettings,
  ERR_UNSUPPORTED_FORMAT,
  PRESET_PARAMETERS,
  UnsupportedFormatError,
} from "./settings";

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

  it("keeps QR as the only selectable barcode format", () => {
    const settings = createSenderSettings();

    settings.setField("barcodeFormat", "QR");

    expect(settings.getState().barcodeFormat).toBe("QR");
  });

  it("rejects selecting JAB with ERR_UNSUPPORTED_FORMAT, leaving state unchanged", () => {
    const settings = createSenderSettings();
    const before = settings.getState();

    expect(() => settings.setField("barcodeFormat", "JAB")).toThrow(
      UnsupportedFormatError,
    );
    try {
      settings.setField("barcodeFormat", "JAB");
      expect.unreachable("selecting JAB should throw");
    } catch (error) {
      expect((error as UnsupportedFormatError).code).toBe(
        ERR_UNSUPPORTED_FORMAT,
      );
    }
    expect(settings.getState()).toEqual(before);
  });
});
