# US-058: Seed-derived symbol indices (constant-size data frames)

**Status:** in-review

**Labels:** `user-story`, `epic: protocol`, `priority: must`, `area: core`
**Epic:** EPIC-03
**Depends on:** US-012, US-016, US-017, US-024, US-032
**Blocks:** —

> **Post-completion follow-up.** EPIC-03 is marked `done`; this ticket reopens
> its wire-format contract to fix a defect discovered during manual testing
> after EPIC-05/06 shipped. It supersedes the data-frame `ix` field defined by
> US-012 and serialized by US-013/US-024, and adjusts the shared fountain codec
> (US-016/US-017) and the receiver's symbol reconstruction (US-032). Treat it as
> a normative frame-schema change, not an isolated bug patch.

## Story

As a **sender streaming a transfer**, I want every data frame to be the same
small size regardless of the encoded symbol's degree, so that repair symbols
never overflow the barcode's capacity and the broadcast keeps advancing instead
of stalling a few seconds in.

## Context

### The defect

The data frame carries `ix`, the **explicit set** of source-symbol indices the
encoded symbol combines (a degree-1 symbol lists one index; a degree-_d_ repair
symbol lists _d_). On the wire (see `serialize.ts`) `ix` is a uint8 count
followed by _d_ × uint16 indices, so a data frame's size **grows with the
symbol's degree** — each extra combined index costs 2 more bytes.

The sender sizes the fountain source-symbol size (`symSz`) to fill the barcode's
optical capacity for a **degree-1** frame (`deriveChunkSize` measures overhead
with `ix: [0]`, one index — US-057). Any symbol of degree ≥ 2 therefore
overflows the chosen QR capacity, `renderQrFrame` throws, and the broadcast
loop's `catch` silently **skips that frame** (`ui/broadcast-view.ts`).

That skip was designed as a rare-tail safety valve, but it is not rare. The
adopted codec (`luby-transform`, ADR 5) draws degrees from the **Ideal Soliton
Distribution**:

- P(degree = 1) = 1 / _k_ (rare — only ~1 symbol in _k_)
- P(degree = 2) = 1 / 2 (the single most common outcome)
- P(degree = _d_) = 1 / (_d_(_d_ − 1)) for _d_ ≥ 2
- Expected degree ≈ ln _k_

So after the _k_ systematic (degree-1) symbols are exhausted, **almost every**
repair symbol is degree ≥ 2 and overflows. The visible symptom: the sender's QR
code streams normally for a second or two (the systematic prefix), then appears
to freeze on one static code (only the header, which does fit, keeps
re-rendering) — reported as "QR generation stalls after a couple of seconds."
Higher-degree symbols are **not** a bug in the codec; they are mathematically
required for the decoder's belief-propagation ("ripple") to cover and resolve
the last source symbols. The bug is that our frame format made per-symbol size
depend on degree while our capacity budget assumed the best case.

### The fix (chosen after a tradeoff review)

Stop transmitting the index set at all. Reuse the frame's existing `seq` field
as a **deterministic seed**: both sender and receiver derive the exact same
degree and index set from `seq` (and the header's source-symbol count `sym`)
using an identical seeded pseudo-random generator. This makes every data frame a
**constant, minimal size** independent of degree — no per-frame index tax, no
overflow, no skipped frames — while preserving the full Ideal Soliton
distribution (so decode convergence is unchanged). It costs **zero** extra wire
bytes, because `seq` is already present.

This is exactly how production fountain codes work (RFC 6330 RaptorQ transmits an
Encoding Symbol ID, not an index list) and it is the seed-based design SI-1
originally specified. That design was abandoned only because `luby-transform`'s
`fountain()` uses non-seeded `Math.random()` — but its `createBlock(indices)`
method is a pure XOR that never touches randomness, so the sender can generate
indices with its own seeded generator and feed them in, and the receiver can
reproduce them from the same seed. The library's decode math is used unchanged.

**Why seed-based beats the alternatives (performance-first):**

- **Goodput** = frameRate × payloadPerFrame × usefulFraction. Seed-based
  maximizes `payloadPerFrame` (the variable `ix` bytes disappear), makes it
  **constant** across all frames, and restores `usefulFraction` to ~1 (no
  skipped frames). Capping the degree and reserving `2·Dmax` bytes on every
  frame (the alternative) taxes payload on _every_ frame — including degree-1 —
  and truncating the soliton tail raises the decode overhead ε (more frames to
  finish), lowering goodput twice over.
- **Scannability / decode rate.** Constant, minimal frame size means a constant,
  lower QR version → faster, more reliable scans on weak cameras, which is
  typically the real goodput bottleneck (see US-056). A degree-reserved budget
  yields variable, larger codes.
- **Decode CPU.** Unchanged XOR cost (inherent to LT), plus a negligible
  per-frame PRNG. No degree cap means no convergence penalty.

## Acceptance Criteria

```gherkin
Feature: Constant-size, seed-derived data frames

  Scenario: A repair symbol renders as a barcode
    Given a payload large enough to require repair symbols
    And any density/ECC combination that can carry a degree-1 data frame
    When the broadcast reaches the fountain (repair) phase
    Then every data frame is encoded and rendered as a barcode
    And no data frame is skipped for exceeding the barcode's capacity

  Scenario: The broadcast keeps advancing indefinitely
    Given a transfer is streaming
    When the systematic (source) symbols have all been shown
    Then the rendered barcode keeps changing to new frames
    And it does not freeze on a single static code

  Scenario: Every data frame is the same size regardless of degree
    Given a fixed density and ECC
    When data frames of differing degree are serialized
    Then all of their serialized byte lengths are equal

  Scenario: Sender and receiver agree on indices from the sequence number
    Given a data frame with sequence number "seq"
    And a header advertising "sym" source symbols
    When the sender builds that frame's encoded symbol
    And the receiver reconstructs the index set from "seq" and "sym"
    Then both use the identical set of source-symbol indices

  Scenario: A late joiner reconstructs the payload
    Given a receiver that joins after the systematic phase
    When it collects enough seed-identified repair frames
    Then it reconstructs the original payload
    And the SHA-256 verification passes
```

## Analysis / Implementation Notes

The change has one new shared primitive (a deterministic index generator) plus
edits that ripple outward from it: codec → protocol schema → serialization →
sender → receiver → docs/tests. Keep the generator as the single source of truth
so sender and receiver can never disagree.

### 1. Shared deterministic index generator (`core/codec/erasure/index.ts`)

Add a pure, exported function that both the sender's `encode` and the receiver's
collection path call:

```ts
export function symbolIndicesForSequence(seq: number, k: number): number[]
```

- **Systematic phase:** `seq < k` ⟹ return `[seq]` (the direct source symbol at
  that index). This preserves the current "yield the k source symbols first, in
  order" behavior and the fast-start systematic prefix US-035's partial preview
  relies on.
- **Repair phase:** `seq >= k` ⟹ seed a small deterministic PRNG from `seq`,
  then sample a degree from the Ideal Soliton Distribution and that many distinct
  indices in `[0, k)`. This must reproduce `luby-transform`'s own
  `getRandomDegree`/`getRandomIndices` logic **exactly** in shape (same
  distribution, same "distinct indices via rejection sampling"), differing only
  in that `Math.random()` is replaced by the seeded generator.

**PRNG choice:** use a tiny, well-defined, deterministic 32-bit generator so the
sender and receiver produce bit-identical sequences across engines. `mulberry32`
is a good fit (single uint32 state, no dependencies):

```ts
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
```

Seed the PRNG purely from `seq` (indices then depend only on `seq` and `k`, which
is all the receiver has). Do not fold in the transfer ID — per-transfer variation
is unnecessary for fountain coverage and would force the receiver to key on `id`
too for no benefit.

**Performance note (do not skip):** `luby-transform`'s `getRandomDegree`
rebuilds an O(_k_) probability/cumulative array on **every** call. The sender
calls it forever and the receiver calls it per received frame, so for large _k_
(e.g. a multi-MB file at the Reliable preset, _k_ in the thousands) that
per-frame O(_k_) allocation is real overhead. Precompute the cumulative
distribution **once per _k_** (memoize by `k`) and binary-search it per symbol,
rather than rebuilding it each call. Keep the index rejection-sampling as-is
(degrees are ~ln _k_, so it is cheap).

Rewire `encode` to use the generator so its _N_-th yielded symbol (0-based) has
indices `symbolIndicesForSequence(N, encoder.k)`:

```ts
export function* encode(payload, symbolSize) {
  const encoder = createEncoder(payload, symbolSize, false);
  for (let seq = 0; ; seq++) {
    yield encoder.createBlock(symbolIndicesForSequence(seq, encoder.k));
  }
}
```

This replaces **both** the current systematic loop and the `encoder.fountain()`
call — `fountain()` (and thus the library's `Math.random()` path) is no longer
used. `createBlock(indices)` is a pure XOR (verified in the library source), so
the produced symbols are valid and decode identically. `buildSymbolFromFrame`
keeps its current signature (it still takes `indices`); only its **caller** on
the receiver changes to pass generated indices (see §5).

Broadcast's `seq` maps 1:1 to `encode`'s yield order today (header interleaving
yields a header without pulling from the generator, so it does not consume a
`seq`). Preserve that invariant — the receiver's `symbolIndicesForSequence`
correctness depends on it.

### 2. Data-frame schema (`core/protocol/data-frame.ts`)

- Remove the `ix` field from the `DataFrame` interface (and therefore from
  `DataFrameFields`). The encoded symbol's indices are no longer carried; they
  are derived from `seq` + the header's `sym`.
- Remove `ix` from `validateDataFrame` (its `isValidIndexSet` check and the
  associated error message). `seq` range validation stays.
- Update the file's header comment: the long explanation of why `ix` is an
  explicit set is now obsolete — replace it with the seed-derived rationale.

### 3. Serialization (`core/protocol/serialize.ts`)

- `serializeDataFrame`: drop the `ix` count byte and the per-index uint16 loop.
  New data-frame layout: type+version byte, `id` (u32), `seq` (u32), `d` (raw
  bytes), `c` (u32). This makes serialized data frames constant size for a fixed
  `symSz`.
- `deserializeDataFrame`: stop reading the `ix` count/indices. After `seq`,
  everything remaining except the trailing 4 checksum bytes is `d`. Keep the
  defensive "return `undefined` on truncation / empty `d`" behavior. Drop the
  `ix.length === 0` guard (there is no `ix`).
- Update the layout comments (the uint16-index bullet and the "variable and
  degree-dependent overhead" wording) to describe the new constant layout.
- `dataFrameOverhead()` in `settings.ts` (§4) and any other capacity math no
  longer need a "degree-1" caveat — overhead is now genuinely constant. Re-check
  that `deriveChunkSize` still reproduces the shipped preset chunk sizes. The
  overhead **shrinks** by the 3 bytes the old `ix: [0]` encoding used (1 count +
  1 uint16), so chunk sizes each grow by 3 bytes; update the constants in ADR 9
  / US-003 to match. **Confirmed outcome:** the envelope dropped from 16 to 13
  bytes and the four chunk sizes rose to Reliable 152, Balanced 521, Fast 1286,
  Maximum 2201 (each +3). ADR 9 and US-003 tables updated accordingly.

### 4. Sender (`sender/broadcast.ts`, `sender/settings.ts`)

- `broadcast.ts`: `buildDataFrame({...})` no longer passes `ix: symbol.indices`.
  `symbol.data` still supplies `d`. `symbol.indices` is now unused here.
- `settings.ts`: `dataFrameOverhead()`'s synthetic frame drops `ix: [0]`. Update
  its comment (no longer "degree-1"; overhead is constant).

### 5. Receiver (`receiver/collection.ts`)

At the point that currently reads `frame.ix`, derive the indices instead:

```ts
const indices = symbolIndicesForSequence(frame.seq, state.header.sym);
const symbol = buildSymbolFromFrame(
  indices,
  frame.d,
  state.header.sym,
  state.header.sz,
);
```

`state.header.sym` (= _k_) is already validated and in scope here, so no new
plumbing is needed. Import `symbolIndicesForSequence` from `core/codec/erasure`.

### 6. Tests

- **New unit tests (`core/codec/erasure/index.test.ts`):**
  - `symbolIndicesForSequence` is deterministic (same `seq`+`k` ⟹ same indices).
  - Systematic mapping: `seq < k` ⟹ `[seq]`.
  - Repair symbols: degree ≥ 1, all indices distinct and in `[0, k)`.
  - Sender/receiver agreement: the indices `encode` uses for its _N_-th symbol
    equal `symbolIndicesForSequence(N, k)`.
  - A full encode → serialize → deserialize → derive-indices → decode round trip
    reconstructs the original payload (extend the existing decode round-trip
    test; keep the "pull more symbols until complete" loop guard from the
    existing flaky-test lesson).
- **Serialization tests (`serialize.test.ts`, `data-frame.test.ts`,
  `checksum.test.ts`, `version.test.ts`):** remove `ix` from all `DataFrame`
  fixtures; add an assertion that two data frames with the same `symSz` but
  different `seq` (hence different derived degree) serialize to equal lengths.
- **Broadcast tests (`sender/broadcast.test.ts`):** the `frame.ix.length`
  assertion is gone; replace the "fits real QR capacity" regression with a check
  that a **repair-phase** frame (e.g. `seq` well past `k`) still fits the
  preset's optical capacity — this is the exact regression this ticket fixes, so
  assert it explicitly per preset.
- **Receiver tests (`collection.test.ts`, `verification.test.ts`,
  `detection.test.ts`):** the local `ix` fixture-builder parameters go away;
  build data-frame bytes without `ix` and let the collection derive indices.
- **E2E (`e2e/sender-broadcast.spec.ts`):** the existing "keeps rendering new
  frames continuously" test already asserts the positive outcome; verify it now
  passes through a sustained repair phase (let it run long enough to be past the
  systematic prefix). No new selectors expected.

### 7. Docs

- **SI-1 (`system-use-cases.adoc`), Data / Symbol Frame Schema:** replace the
  `ix` row with the seed-derived model — the symbol's source indices are derived
  from `seq` and the header's `sym`, not transmitted. Rewrite the `[NOTE]` that
  currently explains why `ix` is an explicit set: the earlier "seed/index" model
  is now the adopted one, achieved by driving `luby-transform.createBlock` with a
  sender-side seeded generator. Remove the "variable and degree-dependent
  overhead / higher-degree symbols may be skipped" wording — overhead is now
  fixed and no symbol is skipped. Update the example JSON (drop `ix`).
- **VR / validation rules:** if a rule references the `ix` field or degree-
  dependent framing (e.g. VR-25's data-frame clause), reword to the constant
  layout.
- **ADR 5 / ADR 9 (`09_architecture_decisions.adoc`):** add a post-implementation
  finding recording the Soliton degree distribution, the stall it caused, and the
  seed-derived resolution; update ADR 9's preset table if chunk sizes changed
  (§3).
- **`04_solution_strategy.adoc` / `08_concepts.adoc`:** update any description of
  the data-frame contents that mentions an index set.
- Regenerate `src/docs/build/html5/arc42/arc42.html`
  (`cd src/docs && ./dtcw generateHtml`) and commit it alongside the chapter
  edits.

## Out of Scope

- Changing the fountain codec library or its degree distribution — the Ideal
  Soliton behavior is correct and stays; only how indices are conveyed changes.
- Capping the maximum symbol degree (rejected on performance grounds above).
- Base64 optical transport (US-031) and per-frame CRC-32 (US-013) — unchanged;
  they wrap the new constant-size payload exactly as before.
- Any change to the header frame schema.

## Definition of Done

- Every data frame — systematic or repair, any preset — encodes, renders, and is
  never skipped for capacity; the broadcast advances indefinitely.
- Serialized data frames are constant size for a fixed `symSz`.
- Sender and receiver derive identical index sets from `seq` + `sym`; a full
  round trip reconstructs the payload and passes SHA-256 verification.
- `pnpm test`, `pnpm lint`, `pnpm format`, and the full `pnpm test:e2e` suite are
  green.
- SI-1, ADRs, and affected chapters updated; `arc42.html` regenerated.
