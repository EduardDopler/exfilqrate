// Fountain Erasure Codec (see arc42 05_building_block_view.adoc).
// Implemented starting with US-016 (Fountain encode).
//
// Wraps `luby-transform` (US-001/ADR 5) behind Ubiquitous-Language-shaped
// types so the rest of the codebase talks about "symbols", not the library's
// own vocabulary.
//
// **Receiver-side finding (US-032):** `luby-transform`'s `EncodedBlock` type
// carries `k`/`bytes`/`checksum` header fields the wire format (US-013,
// US-024) deliberately omits per data frame — assumed "redundant with the
// header's `sym`/`sz` and the per-frame `c`". `k`/`bytes` genuinely are
// (they equal the active header's `sym`/`sz`), but `checksum`
// (`crc32(originalPayload) ^ k`, computed once by the encoder) is *not*: the
// library's own `LtDecoder.addBlock` throws if a fed block's `checksum`
// doesn't match the first block's, and `getDecoded()` throws
// `"Checksum mismatch"` unless the reassembled bytes' checksum matches it
// exactly — a value only the sender (who holds the original payload) can
// compute, and the algorithm to compute it isn't even exported by the
// library. A receiver reconstructing `EncodedBlock`s from wire `DataFrame`s
// has no way to supply a genuine one.
//
// Fix: `buildSymbolFromFrame` supplies a fixed placeholder `checksum` (only
// used by the library for its own *inter-block* consistency check, which
// trivially passes as long as every symbol of one transfer uses the same
// value); `decodeSymbol` no longer calls the library's `getDecoded()`
// (which would throw on that placeholder) and instead reassembles the
// payload itself from the decoder's own public `decodedData`/`meta` state.
// This applies to *every* caller, not just the receiver — it is safe for
// the sender-side round-trip case too, since that path's real checksum
// would have passed the library's gate anyway and reassembles to the exact
// same bytes. The codec's own internal integrity check becomes fully
// redundant with the receiver's application-level SHA-256 check (US-041,
// US-042), which is the real guarantee against corruption.
import {
  createDecoder,
  createEncoder,
  type EncodedBlock,
  type LtDecoder,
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

/** Where one source index's data came from, for progress-grid coloring
 * (arc42 `08_concepts.adoc`, Binary Progress Grid): grey/missing, blue/direct,
 * or green/reconstructed. @see US-018 */
export type SymbolOrigin = "missing" | "direct" | "reconstructed";

/** A point-in-time snapshot of decoding progress. `origins` has one entry per
 * source index (length `0` until the first symbol establishes `k`). @see
 * US-018 */
export interface ProgressSnapshot {
  /** Fraction of the payload recoverable so far, in `[0, 1]`. */
  readonly fraction: number;
  readonly origins: readonly SymbolOrigin[];
}

/** A fountain decoder that accumulates symbols from an unordered pool and
 * reconstructs the original payload once enough independent symbols have
 * arrived, tolerating missing, duplicate, and out-of-order symbols. @see
 * US-017 */
export interface FountainDecoder {
  /** Feeds one symbol to the decoder. Symbols may arrive in any order and be
   * duplicated; duplicates and already-solved symbols are ignored. */
  decodeSymbol(symbol: EncodedSymbol): ReconstructionStatus;
  /** Reports current decoding progress for the progress bar and grid. @see
   * US-018 */
  progress(): ProgressSnapshot;
  /** Returns the raw bytes solved so far for each source index, in order;
   * `undefined` at an index not yet solved. Length `0` until the first
   * symbol establishes `k`. Used for a provisional partial-payload preview
   * before full reconstruction (US-035). @see US-035 */
  partialData(): readonly (Uint8Array | undefined)[];
}

/** Creates a fresh, stateful fountain decoder for one transfer. @see US-017 */
export function createFountainDecoder(): FountainDecoder {
  const decoder = createDecoder();
  const origins: SymbolOrigin[] = [];

  return {
    decodeSymbol(symbol: EncodedSymbol): ReconstructionStatus {
      const wasDirect = symbol.indices.length === 1;
      const complete = decoder.addBlock(symbol);

      if (origins.length === 0 && decoder.meta) {
        origins.push(...Array<SymbolOrigin>(decoder.meta.k).fill("missing"));
      }
      decoder.decodedData.forEach((data, index) => {
        if (data != null && origins[index] === "missing") {
          origins[index] = wasDirect ? "direct" : "reconstructed";
        }
      });

      if (!complete) {
        return { complete: false };
      }
      return { complete: true, payload: assemblePayload(decoder) };
    },
    progress(): ProgressSnapshot {
      const k = decoder.meta?.k ?? 0;
      const fraction = k === 0 ? 0 : decoder.decodedCount / k;
      return { fraction, origins: [...origins] };
    },
    partialData(): readonly (Uint8Array | undefined)[] {
      return [...decoder.decodedData];
    },
  };
}

/**
 * Reassembles the original payload from a decoder's own public state once
 * every source index is solved, replicating `LtDecoder.getDecoded()`'s
 * trailing-slice truncation logic without its checksum gate (see the module
 * doc comment on why that gate cannot be satisfied by a receiver). Safe to
 * call only once `decodedCount === meta.k`. @see US-032
 */
function assemblePayload(decoder: LtDecoder): Uint8Array {
  const meta = decoder.meta;
  const sliceSize = meta.data.length;
  const payload = new Uint8Array(meta.bytes);

  decoder.decodedData.forEach((slice, index) => {
    if (!slice) {
      return;
    }
    const start = index * sliceSize;
    if (start + sliceSize > payload.length) {
      for (let i = 0; i < payload.length - start; i++) {
        payload[start + i] = slice[i] as number;
      }
    } else {
      payload.set(slice, start);
    }
  });

  return payload;
}

/**
 * Builds an `EncodedSymbol` from a decoded data frame's fields, for feeding
 * into `FountainDecoder.decodeSymbol` on the receiver side. The wire format
 * (US-013/US-024) carries only `indices` (`ix`) and `data` (`d`) per frame;
 * `totalSourceSymbols`/`totalPayloadBytes` come from the active header
 * frame's already-validated `sym`/`sz` fields, not a per-block copy. The
 * `checksum` is a fixed placeholder — see the module doc comment on why a
 * receiver cannot supply the codec's own genuine one, and why that is safe.
 * @see US-032
 */
export function buildSymbolFromFrame(
  indices: readonly number[],
  data: Uint8Array,
  totalSourceSymbols: number,
  totalPayloadBytes: number,
): EncodedSymbol {
  return {
    k: totalSourceSymbols,
    bytes: totalPayloadBytes,
    checksum: 0,
    indices: [...indices],
    data,
  };
}
