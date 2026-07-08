// Sender barcode broadcast sequencing (see PRD "Sender Transmission
// Behavior"; SI-1 SYS-SI1-001/SYS-SI1-002; arc42 05_building_block_view.adoc
// — Sender Experience). Wires the fountain codec (US-016) into data frames
// (US-012), interleaves repeated header frames using US-014's
// `headerInterval` semantics, and seals a real per-frame checksum (US-013)
// before each frame is handed off for QR rendering. This module owns *what*
// frame comes next; it does not render, schedule, or paint anything — that
// is `ui/broadcast-view.ts`'s job. @see US-024

import { encode as encodeFountainSymbols } from "../core/codec/erasure";
import { maxOpticalPayloadCapacity } from "../core/codec/qr";
import {
  buildDataFrame,
  buildHeaderFrame,
  PROTOCOL_VERSION,
  sealFrame,
  serializeDataFrame,
  type DataFrame,
  type HeaderFrame,
} from "../core/protocol";
import type { Payload } from "./payload";
import type { SenderSettingsParameters } from "./settings";

/** Everything the broadcast needs to build frames: the reviewed payload, the
 * chosen settings, and the values already established during review
 * (US-021) — the fresh transfer ID (US-044) and the payload's SHA-256
 * (US-041). Reusing those review-time values (rather than drawing a new
 * transfer ID here) keeps the ID the sender saw during review identical to
 * the one that streams. */
export interface BroadcastFields {
  readonly payload: Payload;
  readonly settings: SenderSettingsParameters;
  readonly transferId: number;
  readonly hash: string;
}

/**
 * Returns the symbol size actually usable for `settings`: the requested
 * `chunkSize`, clamped down to whatever a degree-1 data frame can hold at
 * the chosen `densityLevel`/`eccLevel` (measured against the real QR
 * capacity, not assumed). Manual settings let a sender pick density and
 * chunk size independently, and a mismatched combination (e.g. a low
 * density level left paired with a large chunk size) would otherwise make
 * every data frame too big to encode — silently dropping all of them and
 * leaving only the unchanging header frame to render on repeat. Clamping
 * here guarantees at least the systematic (degree-1) source symbols always
 * fit, so a transfer always actually streams data regardless of how the
 * settings were chosen. @see US-024
 *
 * Uses `maxOpticalPayloadCapacity`, not the raw QR byte-mode capacity: the
 * receiver's camera-scanning library only returns a decoded *string*, so
 * frame bytes must survive a Base64 round trip through it, costing ~33%
 * of the raw capacity (US-031).
 */
function effectiveSymbolSize(settings: SenderSettingsParameters): number {
  const overhead = serializeDataFrame(
    buildDataFrame({
      v: PROTOCOL_VERSION,
      id: 1,
      seq: 0,
      ix: [0],
      d: new Uint8Array(0),
    }),
  ).length;
  const capacity = maxOpticalPayloadCapacity(
    settings.densityLevel,
    settings.eccLevel,
  );
  return Math.max(1, Math.min(settings.chunkSize, capacity - overhead));
}

/**
 * Produces the endless, checksum-sealed frame sequence for one transfer: the
 * header frame first, then a source-then-repair-forever data-frame stream
 * (US-016), with the header repeated every `headerRepeatInterval` data
 * frames (US-014). Never terminates on its own — the caller (the broadcast
 * loop) decides when to stop pulling frames, matching "the sender never
 * assumes the receiver is finished". @see US-024
 */
export function* createFrameStream(
  fields: BroadcastFields,
): Generator<HeaderFrame | DataFrame> {
  const { payload, settings, transferId, hash } = fields;
  const symbolSize = effectiveSymbolSize(settings);
  const totalSourceSymbols = Math.max(
    1,
    Math.ceil(payload.byteSize / symbolSize),
  );

  const header = sealFrame(
    buildHeaderFrame({
      v: PROTOCOL_VERSION,
      id: transferId,
      pt: payload.type,
      sz: payload.byteSize,
      ...(payload.type === "file" && payload.fileName
        ? { n: payload.fileName }
        : {}),
      ...(payload.type === "file" && payload.mimeType
        ? { m: payload.mimeType }
        : {}),
      sym: totalSourceSymbols,
      symSz: symbolSize,
      h: hash,
      fps: settings.frameRate,
      ecc: settings.eccLevel,
    }),
  );

  yield header;

  let sequence = 0;
  let dataFramesUntilHeader = settings.headerRepeatInterval;
  for (const symbol of encodeFountainSymbols(payload.bytes, symbolSize)) {
    yield sealFrame(
      buildDataFrame({
        v: PROTOCOL_VERSION,
        id: transferId,
        seq: sequence++,
        ix: symbol.indices,
        d: symbol.data,
      }),
    );

    dataFramesUntilHeader--;
    if (dataFramesUntilHeader === 0) {
      yield header;
      dataFramesUntilHeader = settings.headerRepeatInterval;
    }
  }
}
