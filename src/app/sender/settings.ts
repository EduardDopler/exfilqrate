// Sender settings coordinator (see arc42 05_building_block_view.adoc — Sender
// Experience; supplementary-entity-model.adoc — SenderSettings). Provides the
// preset parameter table from US-003's provisional mapping and applies presets
// or manual field changes, per SI-1 "preset first, manual/advanced behind a
// toggle" and "any deviation from a preset becomes Custom". @see US-022, US-023

import { maxOpticalPayloadCapacity } from "../core/codec/qr";
import { minimumHeaderFrameSize } from "../core/protocol";

/** QR error-correction levels, from lowest to highest recovery. */
export type EccLevel = "L" | "M" | "Q" | "H";

export type PresetName = "Reliable" | "Balanced" | "Fast" | "Maximum";

/** `Custom` is not selectable directly — it results from a manual deviation. */
export type SelectableSettingsName = PresetName | "Custom";

/** The concrete barcode/codec parameters a preset (or manual choice) sets. */
export interface SenderSettingsParameters {
  readonly barcodeFormat: "QR" | "JAB";
  readonly frameRate: number;
  readonly eccLevel: EccLevel;
  /** QR version (1-40), used as the density/symbol level. */
  readonly densityLevel: number;
  readonly headerRepeatInterval: number;
  /** Fraction of extra repair symbols beyond the source symbols. */
  readonly redundancyTarget: number;
  readonly chunkSize: number;
}

/** The full sender settings state, including which preset (if any) is active. */
export interface SenderSettings extends SenderSettingsParameters {
  readonly preset: SelectableSettingsName;
}

/**
 * Provisional preset → parameter mapping from US-003's spike. Values are
 * placeholders pending calibration (EPIC-08); only this table needs updating
 * if they are later corrected.
 *
 * Each `chunkSize` is the largest source-symbol size a degree-1 (systematic)
 * data frame can carry at that density/ECC, measured against the QR code's
 * *optical* capacity — the raw byte-mode capacity reduced by the ~33% Base64
 * transport encoding the receiver's camera-scanning library requires
 * (US-031), then minus the 16-byte degree-1 frame envelope. These are the
 * numbers that actually ship: `broadcast.ts`'s `effectiveSymbolSize` clamp
 * is now a safety net for manual combinations, not the primary sizing
 * mechanism, so a preset's declared `chunkSize` matches its transmitted
 * `symSz` exactly. (Earlier drafts sized these against *raw* capacity, which
 * overstated real throughput by ~25%.)
 */
export const PRESET_PARAMETERS: Record<PresetName, SenderSettingsParameters> = {
  Reliable: {
    barcodeFormat: "QR",
    frameRate: 2,
    eccLevel: "H",
    densityLevel: 15,
    headerRepeatInterval: 5,
    redundancyTarget: 0.5,
    chunkSize: 149,
  },
  Balanced: {
    barcodeFormat: "QR",
    frameRate: 5,
    eccLevel: "Q",
    densityLevel: 25,
    headerRepeatInterval: 10,
    redundancyTarget: 0.25,
    chunkSize: 518,
  },
  Fast: {
    barcodeFormat: "QR",
    frameRate: 10,
    eccLevel: "L",
    densityLevel: 30,
    headerRepeatInterval: 20,
    redundancyTarget: 0.15,
    chunkSize: 1283,
  },
  Maximum: {
    barcodeFormat: "QR",
    frameRate: 15,
    eccLevel: "L",
    densityLevel: 40,
    headerRepeatInterval: 30,
    redundancyTarget: 0.1,
    chunkSize: 2198,
  },
};

/** The default preset, per the entity model's "Default Balanced" note. */
const DEFAULT_PRESET: PresetName = "Balanced";

/**
 * Result code raised when a sender selects a disabled or future barcode
 * format (only JAB, in v1). Mirrors the shared result model in
 * `system-use-cases.adoc`. @see US-027
 */
export const ERR_UNSUPPORTED_FORMAT = "ERR_UNSUPPORTED_FORMAT";

/** Error thrown when an unsupported barcode format is selected. @see US-027 */
export class UnsupportedFormatError extends Error {
  readonly code = ERR_UNSUPPORTED_FORMAT;

  constructor(
    message = "JAB is not supported yet; it will arrive in a later version.",
  ) {
    super(message);
    this.name = "UnsupportedFormatError";
  }
}

/**
 * Result code raised when a density level/ECC level combination is too small
 * to carry even a header frame — every frame would silently fail to encode
 * and nothing would ever stream. @see US-023
 */
export const ERR_DENSITY_TOO_LOW = "ERR_DENSITY_TOO_LOW";

/** Error thrown when density/ECC cannot hold even a minimal header frame.
 * @see US-023 */
export class DensityTooLowError extends Error {
  readonly code = ERR_DENSITY_TOO_LOW;

  constructor(
    message = "This density level is too low for the chosen ECC level to carry a header at all. Raise the density level or lower the ECC level.",
  ) {
    super(message);
    this.name = "DensityTooLowError";
  }
}

/** Whether `densityLevel`/`eccLevel` can hold at least the smallest possible
 * header frame. Uses `maxOpticalPayloadCapacity`, not the raw QR byte-mode
 * capacity, since frame bytes must survive a Base64 transport round trip
 * through the receiver's camera-scanning library (US-031). @see US-023 */
function canCarryHeader(densityLevel: number, eccLevel: EccLevel): boolean {
  return (
    maxOpticalPayloadCapacity(densityLevel, eccLevel) >=
    minimumHeaderFrameSize()
  );
}

export type SenderSettingsListener = (state: SenderSettings) => void;

export interface SenderSettingsCoordinator {
  getState(): SenderSettings;
  subscribe(listener: SenderSettingsListener): () => void;
  /** Applies a preset's full concrete parameter tuple atomically. @see US-022 */
  selectPreset(preset: PresetName): void;
  /**
   * Applies one manual field change. The active preset becomes `Custom`
   * unless the resulting settings still match a preset's tuple exactly.
   * Throws {@link UnsupportedFormatError} for a disabled barcode format
   * (`JAB`) without changing state. Throws {@link DensityTooLowError} for a
   * `densityLevel`/`eccLevel` change that would leave the combination unable
   * to carry even a header frame, without changing state. @see US-023,
   * US-027
   */
  setField<K extends keyof SenderSettingsParameters>(
    field: K,
    value: SenderSettingsParameters[K],
  ): void;
}

/**
 * Finds the preset whose full parameter tuple matches `parameters` exactly,
 * or `"Custom"` when none does. Shared by `selectPreset` (always matches, by
 * construction) and `setField` (may or may not match after a manual change).
 */
function derivePresetName(
  parameters: SenderSettingsParameters,
): SelectableSettingsName {
  for (const [name, preset] of Object.entries(PRESET_PARAMETERS) as [
    PresetName,
    SenderSettingsParameters,
  ][]) {
    if (
      preset.barcodeFormat === parameters.barcodeFormat &&
      preset.frameRate === parameters.frameRate &&
      preset.eccLevel === parameters.eccLevel &&
      preset.densityLevel === parameters.densityLevel &&
      preset.headerRepeatInterval === parameters.headerRepeatInterval &&
      preset.redundancyTarget === parameters.redundancyTarget &&
      preset.chunkSize === parameters.chunkSize
    ) {
      return name;
    }
  }
  return "Custom";
}

/** Creates a sender settings coordinator, defaulting to Balanced. @see US-022 */
export function createSenderSettings(): SenderSettingsCoordinator {
  let state: SenderSettings = {
    preset: DEFAULT_PRESET,
    ...PRESET_PARAMETERS[DEFAULT_PRESET],
  };
  const listeners = new Set<SenderSettingsListener>();

  const notify = (): void => {
    for (const listener of listeners) {
      listener(state);
    }
  };

  return {
    getState() {
      return state;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    selectPreset(preset) {
      state = { preset, ...PRESET_PARAMETERS[preset] };
      notify();
    },
    setField(field, value) {
      if (field === "barcodeFormat" && value !== "QR") {
        throw new UnsupportedFormatError();
      }
      if (field === "densityLevel" || field === "eccLevel") {
        const candidateDensity =
          field === "densityLevel" ? (value as number) : state.densityLevel;
        const candidateEcc =
          field === "eccLevel" ? (value as EccLevel) : state.eccLevel;
        if (!canCarryHeader(candidateDensity, candidateEcc)) {
          throw new DensityTooLowError();
        }
      }
      const parameters: SenderSettingsParameters = { ...state, [field]: value };
      state = { ...parameters, preset: derivePresetName(parameters) };
      notify();
    },
  };
}
