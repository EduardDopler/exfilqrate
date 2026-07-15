// Sender settings coordinator (see arc42 05_building_block_view.adoc — Sender
// Experience; supplementary-entity-model.adoc — SenderSettings). Provides the
// preset parameter table from US-003's provisional mapping and applies presets
// or manual field changes, per SI-1 "preset first, manual/advanced behind a
// toggle" and "any deviation from a preset becomes Custom". @see US-022, US-023

import { maxOpticalPayloadCapacity } from "../core/codec/qr";
import {
  buildDataFrame,
  minimumHeaderFrameSize,
  PROTOCOL_VERSION,
  serializeDataFrame,
} from "../core/protocol";

/** QR error-correction levels, from lowest to highest recovery. */
export type EccLevel = "L" | "M" | "Q" | "H";

export type PresetName = "Reliable" | "Balanced" | "Fast" | "Aggressive";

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
}

/**
 * The full sender settings state, including which preset (if any) is active
 * and the derived `chunkSize`. `chunkSize` is NOT an independently settable
 * parameter (see `deriveChunkSize`'s doc comment for why) — it is always
 * recomputed from `densityLevel`/`eccLevel` whenever state changes, so the
 * displayed value and the transmitted `symSz` (`broadcast.ts`) can never
 * drift apart. @see US-057
 */
export interface SenderSettings extends SenderSettingsParameters {
  readonly preset: SelectableSettingsName;
  readonly chunkSize: number;
}

/**
 * Preset → parameter mapping. Retuned against real-device measurement
 * (EPIC-08 calibration on the reference hardware): the Fast preset is the
 * empirically-verified reliable ceiling (fps 5, ECC M, QR version 20) that
 * still reads back at ~100% success, and Aggressive pushes just slightly
 * beyond it for stronger devices/conditions. Only this table needs updating
 * if the values are later recalibrated.
 *
 * No `chunkSize` field here (US-057) — it is derived from `densityLevel`/
 * `eccLevel` by `deriveChunkSize`, so a preset's declared density/ECC always
 * yields exactly the numbers this table used to hard-code (Reliable 131,
 * Balanced 260, Fast 485, Aggressive 569): the largest source-symbol size a
 * data frame can carry at that density/ECC, measured against the QR code's
 * *optical* capacity — the raw byte-mode capacity reduced by the ~33% Base64
 * transport encoding the receiver's camera-scanning library requires
 * (US-031), then minus the frame envelope.
 *
 * `redundancyTarget` only feeds the theoretical preflight ETA and the
 * "receiver may be done" hint timing (`estimate.ts`) — it does not change the
 * endless live stream — so it *ascends* with the preset's aggressiveness: a
 * riskier preset realistically needs more repair overhead before the
 * receiver is likely done, so its hint should appear later.
 */
export const PRESET_PARAMETERS: Record<PresetName, SenderSettingsParameters> = {
  Reliable: {
    barcodeFormat: "QR",
    frameRate: 3,
    eccLevel: "H",
    densityLevel: 14,
    headerRepeatInterval: 5,
    redundancyTarget: 0.25,
  },
  Balanced: {
    barcodeFormat: "QR",
    frameRate: 4,
    eccLevel: "Q",
    densityLevel: 17,
    headerRepeatInterval: 10,
    redundancyTarget: 0.4,
  },
  Fast: {
    barcodeFormat: "QR",
    frameRate: 5,
    eccLevel: "M",
    densityLevel: 20,
    headerRepeatInterval: 10,
    redundancyTarget: 0.6,
  },
  Aggressive: {
    barcodeFormat: "QR",
    frameRate: 7,
    eccLevel: "M",
    densityLevel: 22,
    headerRepeatInterval: 15,
    redundancyTarget: 0.75,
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

let dataFrameOverheadCache: number | undefined;

/** Byte length of a serialized data frame's fixed envelope (type/version
 * byte, transfer ID, sequence, per-frame checksum) with an empty payload.
 * Constant for every frame since US-058 removed the per-frame source-symbol
 * index set (the envelope no longer varies with the symbol's degree).
 * Memoized since it never changes at runtime. @see US-057, US-058 */
function dataFrameOverhead(): number {
  if (dataFrameOverheadCache === undefined) {
    dataFrameOverheadCache = serializeDataFrame(
      buildDataFrame({
        v: PROTOCOL_VERSION,
        id: 1,
        seq: 0,
        d: new Uint8Array(0),
      }),
    ).length;
  }
  return dataFrameOverheadCache;
}

/**
 * Derives the fountain source-symbol (chunk) size from `densityLevel`/
 * `eccLevel`: the largest payload a data frame can carry at that density/ECC,
 * measured against the real *optical* QR capacity (not the raw byte-mode
 * capacity — frame bytes must survive a Base64 transport round trip through
 * the receiver's camera-scanning library, US-031). Since US-058 the data
 * frame is a constant size regardless of the symbol's degree, so this single
 * "fill the code" value fits every symbol the encoder produces.
 *
 * Chunk size is deliberately NOT an independent setting (US-057): for a
 * fixed density/ECC, under-filling a QR code buys no extra reliability
 * (module size and error correction are already fixed by density/ECC; loss
 * tolerance is `redundancyTarget`'s job) and just leaves the spare capacity
 * as inert QR padding codewords, while over-filling is simply invalid. The
 * only sizing that is ever correct is "fill the code", so this function is
 * the single source of truth both the settings coordinator (for display)
 * and the broadcast loop (for the actual transmitted `symSz`) use — they
 * can never drift apart. @see US-057
 */
export function deriveChunkSize(
  densityLevel: number,
  eccLevel: EccLevel,
): number {
  const capacity = maxOpticalPayloadCapacity(densityLevel, eccLevel);
  return Math.max(1, capacity - dataFrameOverhead());
}

/**
 * Total fountain source symbols (`k`) that a payload of `byteSize` splits
 * into at `densityLevel`/`eccLevel`'s derived chunk size — at least one,
 * even for a payload smaller than a single symbol. Shared by the broadcast
 * loop (US-024's `createFrameStream`), the live payload summary (US-060),
 * and the visual broadcast progress gauge (US-061), so all three can never
 * disagree about `k` for the same settings. @see US-061
 */
export function sourceSymbolCount(
  byteSize: number,
  densityLevel: number,
  eccLevel: EccLevel,
): number {
  const chunkSize = deriveChunkSize(densityLevel, eccLevel);
  return Math.max(1, Math.ceil(byteSize / chunkSize));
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
 *
 * No `chunkSize` comparison (US-057): since chunk size is derived from
 * `densityLevel`/`eccLevel`, matching those two already implies a matching
 * chunk size, so comparing it too would be redundant.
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
      preset.redundancyTarget === parameters.redundancyTarget
    ) {
      return name;
    }
  }
  return "Custom";
}

/** Builds a full `SenderSettings` state from a preset name and its parameter
 * tuple, computing the derived `chunkSize` from the tuple's `densityLevel`/
 * `eccLevel`. The computed fields are spread last so they always win over
 * any stale `preset`/`chunkSize` keys carried on `parameters` at runtime
 * (see the repo's "object spread order" note). @see US-057 */
function buildSettingsState(
  preset: SelectableSettingsName,
  parameters: SenderSettingsParameters,
): SenderSettings {
  return {
    ...parameters,
    preset,
    chunkSize: deriveChunkSize(parameters.densityLevel, parameters.eccLevel),
  };
}

/** Creates a sender settings coordinator, defaulting to Balanced. @see US-022 */
export function createSenderSettings(): SenderSettingsCoordinator {
  let state: SenderSettings = buildSettingsState(
    DEFAULT_PRESET,
    PRESET_PARAMETERS[DEFAULT_PRESET],
  );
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
      state = buildSettingsState(preset, PRESET_PARAMETERS[preset]);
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
      state = buildSettingsState(derivePresetName(parameters), parameters);
      notify();
    },
  };
}
