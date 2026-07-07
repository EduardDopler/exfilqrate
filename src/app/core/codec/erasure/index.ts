// Fountain Erasure Codec (see arc42 05_building_block_view.adoc).
// Implemented starting with US-016 (Fountain encode).
//
// Wraps `luby-transform` (US-001/ADR 5) behind Ubiquitous-Language-shaped
// types so the rest of the codebase talks about "symbols", not the library's
// own vocabulary.
import { createEncoder, type EncodedBlock } from "luby-transform";

/** A single systematic (source) or repair symbol produced by the fountain
 * encoder. `indices.length === 1` marks a systematic symbol carrying one
 * source slice directly; a longer `indices` array marks a repair symbol,
 * the XOR combination of the source slices at those indices. @see US-016 */
export type EncodedSymbol = EncodedBlock;

/**
 * Encodes `payload` into an endless stream of fountain symbols.
 *
 * Yields the `k = ceil(payload.length / symbolSize)` systematic source
 * symbols first, one per slice in order, then yields randomized repair
 * symbols forever. Compression is intentionally disabled: this module's
 * scope is the codec only, so each source symbol's byte length stays exactly
 * `symbolSize` (a preset's fountain chunk size, ADR 5), which downstream
 * sender-side chunk planning depends on.
 *
 * @see US-016
 */
export function* encode(
  payload: Uint8Array,
  symbolSize: number,
): Generator<EncodedSymbol> {
  const encoder = createEncoder(payload, symbolSize, false);
  for (let index = 0; index < encoder.k; index++) {
    yield encoder.createBlock([index]);
  }
  yield* encoder.fountain();
}
