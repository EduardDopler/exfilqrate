# US-001: Evaluate and select the fountain erasure coding implementation

**Status:** in-review

**Labels:** `user-story`, `epic: discovery`, `priority: must`, `type: spike`
**Epic:** EPIC-01
**Depends on:** —
**Blocks:** US-016, US-017, US-018

## Story

As the **project team**, I want to choose (adopt or build) a permissively
licensed fountain-style erasure codec, so that the transfer pipeline has a proven
reliability core with no copyleft obligations.

## Context

v1 must use fountain-style erasure coding if a suitable implementation can be
found or built; RaptorQ is not mandatory. If none is suitable, v1 pauses rather
than shipping a repeated-indexed-chunk fallback. The codec must run in the
browser (TypeScript or WASM).

## Acceptance Criteria

```gherkin
Feature: Fountain codec selection

  Scenario: A suitable codec is chosen
    Given candidate fountain-style codecs have been surveyed
    When each is assessed for license, browser/offline fit, and behavior with
      missing, duplicate, and out-of-order symbols
    Then one implementation is selected or a build approach is defined
    And the choice carries no GPL/AGPL/LGPL or unclear-license obligations

  Scenario: No suitable codec exists
    Given no candidate meets the criteria
    When the evaluation concludes
    Then the finding is recorded and v1 implementation is paused per the PRD
```

- Evaluation covers text and binary payloads, deterministic unit-testability, and
  progress-grid support for directly received vs reconstructed symbols.
- TypeScript/WASM integration cost and decoder performance risk are documented.
- Outcome feeds the decision record (US-004).

## References

- PRD: _Erasure Coding_, _Required Technical Discovery_, _Dependency and License
  Policy_.

## Analysis (2026-07-07 09:00)

**Approach:** This is a spike/decision ticket (EPIC-01). The deliverable is a
documented library choice, not production code. I surveyed candidate fountain
codecs reachable from npm, weighing them against the PRD's _Erasure Coding_ and
_Required Technical Discovery_ sections and the project's dependency/license
policy.

**Candidates surveyed:**

| Candidate | License | Runtime | Notes |
|---|---|---|---|
| [`luby-transform`](https://www.npmjs.com/package/luby-transform) (`qifi-dev/qrs`) | MIT | Pure TypeScript | Purpose-built for streaming data over animated QR codes (the `qrs` project, 1.6k GitHub stars, live demo at qrss.netlify.app). Systematic-phase support via `encoder.createBlock(indices)`; random repair phase via `encoder.fountain()` (Ideal Soliton Distribution). No native/WASM build step. |
| [`raptorq`](https://www.npmjs.com/package/raptorq) (wraps `cberner/raptorq`, RFC 6330) | Apache-2.0 | Rust compiled to WASM via napi/wasm bindings | Mature, benchmarked, spec-compliant RaptorQ. Requires a WASM toolchain/loader in the browser bundle and has had no publish in 3 years (version 1.7.24), raising maintenance risk for a browser target. |
| `@davidcal/fec-raptorq` | MIT | Node wrapper around RaptorQ | Marketed as a Node.js wrapper; unclear first-class browser/ESM support, low adoption (0 dependents). |
| `ltcode`, `luby` (other LT implementations) | MIT | Pure JS | Low adoption (0 dependents, tens of weekly downloads), unmaintained, no evidence of test coverage for missing/duplicate/out-of-order symbols. |

**Decision:** Adopt **`luby-transform`** (MIT license) as the fountain erasure
coding implementation.

**Rationale:**

- **License:** MIT is on the preferred list in the PRD's _Dependency and
  License Policy_ — no GPL/AGPL/LGPL or unclear obligations.
- **Browser/offline fit:** Pure TypeScript, zero native/WASM dependencies (only
  an optional `js-base64` helper for string transport we do not need, since
  frame payloads are already binary). This satisfies the offline-PWA and
  bundle-size goals with the lowest possible integration cost.
- **Behavior with missing/duplicate/out-of-order symbols:** The decoder's
  `addBlock()` accepts blocks incrementally in any arrival order and reports
  whether decoding succeeded after each addition, matching the PRD requirement
  to tolerate missing, duplicate, and out-of-order symbols. Systematic-phase
  blocks (one block per source index) can be produced with
  `encoder.createBlock(indices)`, which lets US-016 implement the systematic
  phase described in arc42 ADR 2 before switching to `encoder.fountain()` for
  the repair phase.
- **Provenance:** The library was extracted from `qifi-dev/qrs`, a project that
  solves the same problem exfilqrate solves (streaming arbitrary data through a
  sequence of QR codes), which is strong evidence it fits this exact use case.
- **Progress-grid support:** Each `EncodedBlock` exposes `indices`, so the
  receiver can distinguish directly-received single-index (systematic) symbols
  from reconstructed multi-index (repair) symbols, which US-036's binary
  progress grid needs.

**Rejected alternatives:**

- `raptorq` (WASM/RFC 6330): rejected for v1 due to added WASM integration and
  build-toolchain cost, and a 3-year publishing gap on the npm wrapper. Its
  Apache-2.0-licensed Rust core remains a fallback if `luby-transform`'s
  performance or robustness proves insufficient during US-016/US-017
  implementation.
- `@davidcal/fec-raptorq`, `ltcode`, `luby`: rejected for low adoption, unclear
  browser support, and no visible test coverage for the erasure scenarios the
  PRD requires.

**Remaining risks (carried into US-016/US-017):**

- `luby-transform` is a small, pre-1.0 package (version `0.2.0`, ~150 weekly
  downloads). Pin the exact version and vendor the source internally if
  upstream is abandoned.
- The library uses non-seeded randomness (`Math.random()`) internally for the
  Ideal Soliton Distribution, so exact-output unit tests must assert
  round-trip properties (encode → lose/duplicate/reorder symbols → decode →
  original bytes) rather than exact byte-for-byte snapshots of generated
  blocks.
- Decoder performance on constrained mobile CPUs for larger file payloads is
  unverified; the PRD marks performance benchmarks as optional (not a v1
  release gate), so this is tracked as a risk, not a blocker.

**TDD school:** Not applicable — no production code is required for this
spike. Implementation-level TDD choices are deferred to US-016 (fountain
encode) and US-017 (fountain decode).

**Open questions:** None blocking. Whether to vendor `luby-transform`'s source
instead of depending on the npm package can be revisited if the upstream
project stalls further.
