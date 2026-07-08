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
 * A small deterministic PRNG (mulberry32): single uint32 state, no
 * dependencies, and bit-identical across JavaScript engines. It replaces
 * `luby-transform`'s own `Math.random()`-based degree/index selection so the
 * sender and receiver can reproduce the exact same encoding from a shared
 * seed rather than transmitting the index set per frame (US-058). @see US-058
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The cumulative Ideal Soliton Distribution for a given `k`, memoized. The
 * distribution is `ρ(1) = 1/k` and `ρ(d) = 1/(d(d-1))` for `d ≥ 2` — the same
 * distribution `luby-transform`'s `getRandomDegree` uses, but precomputed once
 * per `k` and reused. The library rebuilds this O(k) array on *every* draw;
 * since the sender draws forever and the receiver draws per received frame,
 * memoizing it matters for large `k` (a multi-MB payload at a tight preset has
 * `k` in the thousands). @see US-058
 */
const cumulativeSolitonByK = new Map<number, readonly number[]>();

function cumulativeSoliton(k: number): readonly number[] {
  const cached = cumulativeSolitonByK.get(k);
  if (cached) {
    return cached;
  }
  const cumulative: number[] = new Array<number>(k);
  let running = 0;
  for (let d = 1; d <= k; d++) {
    running += d === 1 ? 1 / k : 1 / (d * (d - 1));
    cumulative[d - 1] = running;
  }
  cumulativeSolitonByK.set(k, cumulative);
  return cumulative;
}

/** Draws a degree in `[1, k]` from the Ideal Soliton Distribution using `rng`
 * (a value in `[0, 1)`), via binary search over the cumulative distribution.
 * Mirrors `luby-transform`'s `getRandomDegree` shape. @see US-058 */
function solitonDegree(k: number, rng: () => number): number {
  const cumulative = cumulativeSoliton(k);
  const target = rng();
  let low = 0;
  let high = k - 1;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (target < (cumulative[mid] as number)) {
      high = mid;
    } else {
      low = mid + 1;
    }
  }
  return low + 1;
}

/** Draws `degree` distinct indices in `[0, k)` using `rng`, via rejection
 * sampling — the same approach as `luby-transform`'s `getRandomIndices`, but
 * seeded. Degrees average ~ln(k), so collisions are rare and this stays cheap.
 * @see US-058 */
function distinctIndices(
  k: number,
  degree: number,
  rng: () => number,
): number[] {
  const indices = new Set<number>();
  while (indices.size < degree) {
    indices.add(Math.floor(rng() * k));
  }
  return [...indices];
}

/**
 * Derives the source-symbol index set for the data frame at sequence number
 * `seq`, given `k` total source symbols. This is the single source of truth
 * both the sender's `encode` and the receiver's reconstruction use, so they
 * can never disagree without transmitting the index set per frame (US-058):
 *
 * - `seq < k` is the **systematic** phase: the frame carries source slice
 *   `seq` directly (degree 1). This preserves the "source symbols first, in
 *   order" behavior a late joiner and the partial-text preview (US-035) rely
 *   on.
 * - `seq >= k` is the **repair** phase: a PRNG seeded solely from `seq` (all
 *   the receiver has, besides `k`) draws a degree from the Ideal Soliton
 *   Distribution and that many distinct indices.
 *
 * @see US-058
 */
export function symbolIndicesForSequence(seq: number, k: number): number[] {
  if (seq < k) {
    return [seq];
  }
  const rng = mulberry32(seq);
  const degree = solitonDegree(k, rng);
  return distinctIndices(k, degree, rng);
}

/**
 * Encodes `payload` into an endless stream of fountain symbols.
 *
 * The `N`-th yielded symbol (0-based) carries the index set
 * `symbolIndicesForSequence(N, k)`: the first `k = ceil(payload.length /
 * symbolSize)` symbols are the systematic source slices in order, then repair
 * symbols forever. The index set is derived deterministically from the
 * sequence number rather than the library's non-seeded `fountain()`, so a
 * receiver reproduces the same sets from `seq` alone and no index set need be
 * transmitted (US-058). `createBlock(indices)` is a pure XOR of the selected
 * slices, so the produced symbols decode identically. Compression is disabled
 * so each source symbol's byte length stays exactly `symbolSize` (a preset's
 * fountain chunk size, ADR 5), which downstream sender-side chunk planning
 * depends on.
 *
 * @see US-016, US-058
 */
export function* encode(
  payload: Uint8Array,
  symbolSize: number,
): Generator<EncodedSymbol> {
  const encoder = createEncoder(payload, symbolSize, false);
  for (let seq = 0; ; seq++) {
    yield encoder.createBlock(symbolIndicesForSequence(seq, encoder.k));
  }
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
