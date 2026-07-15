// Sender barcode broadcast sequencing (see PRD "Sender Transmission
// Behavior"; SI-1 SYS-SI1-001/SYS-SI1-002; arc42 05_building_block_view.adoc
// — Sender Experience). Wires the fountain codec (US-016) into data frames
// (US-012), interleaves repeated header frames using US-014's
// `headerInterval` semantics, and seals a real per-frame checksum (US-013)
// before each frame is handed off for QR rendering. This module owns *what*
// frame comes next; it does not render, schedule, or paint anything — that
// is `ui/broadcast-view.ts`'s job. @see US-024

import { encode as encodeFountainSymbols } from "../core/codec/erasure";
import {
  buildDataFrame,
  buildHeaderFrame,
  PROTOCOL_VERSION,
  sealFrame,
  type DataFrame,
  type HeaderFrame,
} from "../core/protocol";
import type { Payload } from "./payload";
import {
  deriveChunkSize,
  sourceSymbolCount,
  type SenderSettingsParameters,
} from "./settings";

/** Everything the broadcast needs to build frames: the payload, the chosen
 * settings, and the values already established when the transfer began
 * (`sender/summary.ts`'s `beginTransfer`) — the fresh transfer ID (US-044)
 * and the payload's SHA-256 (US-041). Reusing those values (rather than
 * drawing a new transfer ID here) keeps the ID the sender saw before
 * starting identical to the one that streams. */
export interface BroadcastFields {
  readonly payload: Payload;
  readonly settings: SenderSettingsParameters;
  readonly transferId: number;
  readonly hash: string;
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
  const symbolSize = deriveChunkSize(settings.densityLevel, settings.eccLevel);
  const totalSourceSymbols = sourceSymbolCount(
    payload.byteSize,
    settings.densityLevel,
    settings.eccLevel,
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
