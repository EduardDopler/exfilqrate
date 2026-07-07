// Fountain Erasure Codec (see arc42 05_building_block_view.adoc).
// Implemented starting with US-016 (Fountain encode).
//
// Wraps `luby-transform` (US-001/ADR 5) behind Ubiquitous-Language-shaped
// types so the rest of the codebase talks about "symbols", not the library's
// own vocabulary.
import {
  createDecoder,
  createEncoder,
  type EncodedBlock,
} from "luby-transform";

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

/** Outcome of feeding one symbol to a fountain decoder. `complete` is `true`
 * exactly once the full payload has been reconstructed, at which point
 * `payload` carries the original bytes. @see US-017 */
export type ReconstructionStatus =
  | { readonly complete: true; readonly payload: Uint8Array }
  | { readonly complete: false };

/** A fountain decoder that accumulates symbols from an unordered pool and
 * reconstructs the original payload once enough independent symbols have
 * arrived, tolerating missing, duplicate, and out-of-order symbols. @see
 * US-017 */
export interface FountainDecoder {
  /** Feeds one symbol to the decoder. Symbols may arrive in any order and be
   * duplicated; duplicates and already-solved symbols are ignored. */
  decodeSymbol(symbol: EncodedSymbol): ReconstructionStatus;
}

/** Creates a fresh, stateful fountain decoder for one transfer. @see US-017 */
export function createFountainDecoder(): FountainDecoder {
  const decoder = createDecoder();

  return {
    decodeSymbol(symbol: EncodedSymbol): ReconstructionStatus {
      const complete = decoder.addBlock(symbol);
      if (!complete) {
        return { complete: false };
      }
      return { complete: true, payload: decoder.getDecoded()! };
    },
  };
}
