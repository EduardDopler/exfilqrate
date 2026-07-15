import { describe, expect, it } from "vitest";

import {
  createSenderSettings,
  DensityTooLowError,
  deriveChunkSize,
  ERR_DENSITY_TOO_LOW,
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
      chunkSize: deriveChunkSize(
        PRESET_PARAMETERS.Balanced.densityLevel,
        PRESET_PARAMETERS.Balanced.eccLevel,
      ),
    });
  });

  it.each(["Reliable", "Balanced", "Fast", "Aggressive"] as const)(
    "applies the %s preset's full concrete parameter tuple",
    (preset) => {
      const settings = createSenderSettings();

      settings.selectPreset(preset);

      expect(settings.getState()).toEqual({
        preset,
        ...PRESET_PARAMETERS[preset],
        chunkSize: deriveChunkSize(
          PRESET_PARAMETERS[preset].densityLevel,
          PRESET_PARAMETERS[preset].eccLevel,
        ),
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

    settings.setField("frameRate", 7);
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

// US-023: reject a density/ECC combination that cannot carry a header at all.
describe("density/ECC validation", () => {
  it("rejects a density level too low for the current ECC level, leaving state unchanged", () => {
    const settings = createSenderSettings(); // Balanced: densityLevel 17, ecc "Q"
    const before = settings.getState();

    expect(() => settings.setField("densityLevel", 1)).toThrow(
      DensityTooLowError,
    );
    try {
      settings.setField("densityLevel", 1);
      expect.unreachable("an unusably low density level should throw");
    } catch (error) {
      expect((error as DensityTooLowError).code).toBe(ERR_DENSITY_TOO_LOW);
    }
    expect(settings.getState()).toEqual(before);
  });

  it("rejects an ECC level too strong for the current density level, leaving state unchanged", () => {
    const settings = createSenderSettings();
    settings.setField("eccLevel", "L"); // still density 25, plenty of room
    // "L" fits at density 6 (100 bytes of optical payload capacity >= 90,
    // after accounting for the Base64 transport encoding — US-031).
    settings.setField("densityLevel", 6);
    const before = settings.getState();

    // "H" needs far more room than "L" at the same density; density 6 does
    // not have enough optical payload capacity (43 bytes) to carry even a
    // minimal header.
    expect(() => settings.setField("eccLevel", "H")).toThrow(
      DensityTooLowError,
    );
    expect(settings.getState()).toEqual(before);
  });

  it("accepts a density level that leaves just enough room for a header at the current ECC level", () => {
    const settings = createSenderSettings();

    // Default ECC is "Q"; density 9 is the smallest that clears the 90-byte
    // minimum header size once Base64 transport overhead (US-031) is
    // accounted for (97 bytes of optical payload capacity).
    expect(() => settings.setField("densityLevel", 9)).not.toThrow();
    expect(settings.getState().densityLevel).toBe(9);
  });
});

// US-057: chunk size is derived from density/ECC, not an independent setting.
describe("derived chunk size", () => {
  it("equals deriveChunkSize's result for the current density/ECC", () => {
    const settings = createSenderSettings();

    const state = settings.getState();
    expect(state.chunkSize).toBe(
      deriveChunkSize(state.densityLevel, state.eccLevel),
    );
  });

  it("updates when the density level changes", () => {
    const settings = createSenderSettings();
    const before = settings.getState().chunkSize;

    settings.setField("densityLevel", 10);

    const after = settings.getState();
    expect(after.chunkSize).toBe(
      deriveChunkSize(after.densityLevel, after.eccLevel),
    );
    expect(after.chunkSize).not.toBe(before);
  });

  it("updates when the ECC level changes", () => {
    const settings = createSenderSettings();
    const before = settings.getState().chunkSize;

    settings.setField("eccLevel", "L");

    const after = settings.getState();
    expect(after.chunkSize).toBe(
      deriveChunkSize(after.densityLevel, after.eccLevel),
    );
    expect(after.chunkSize).not.toBe(before);
  });

  it("matches a preset's transmitted symbol size exactly", () => {
    const settings = createSenderSettings();
    settings.selectPreset("Aggressive");

    const state = settings.getState();
    expect(state.chunkSize).toBe(
      deriveChunkSize(
        PRESET_PARAMETERS.Aggressive.densityLevel,
        PRESET_PARAMETERS.Aggressive.eccLevel,
      ),
    );
  });
});
