# EPIC-02: Application Shell, PWA & Foundation

**Status:** in-progress

**Labels:** `epic`, `epic: foundation`, `priority: must`

## Summary

Establish the application skeleton: the build toolchain, the operation-mode
selection between Sender and Receiver, offline-capable PWA behavior, volatile
in-memory transfer state, and the New Transfer reset. This is the frame that all
feature epics plug into.

## Goal

Give users a fast, installable, offline-first app that starts in a clear mode and
never persists payload data.

## Scope

- Project scaffolding: Vite, TypeScript strict, Vitest, Playwright, Prettier,
  pnpm.
- Sender/Receiver mode selection that is clear and reversible before a transfer.
- Service-worker asset caching for offline sender and receiver operation.
- In-memory-only transfer state that resets on reload or PWA restart.
- New Transfer action that clears payload and transfer state.
- Non-blocking PWA update notification.

## Out of Scope

- Transfer, codec, and camera logic (later epics).

## Dependencies

- Depends on: EPIC-01 (stack decisions inform tooling choices).
- Blocks: EPIC-05, EPIC-06, EPIC-09.

## Child User Stories

- US-005 Scaffold the project and toolchain
- US-006 Select Sender or Receiver operation mode
- US-007 Provide offline-capable PWA caching
- US-008 Reset active transfer state on reload
- US-009 Clear state with a New Transfer action
- US-010 Offer a non-blocking PWA update

## References

- PRD: _Operation Mode Selection_, _Transfer State and Persistence_, _Offline
  PWA_, _App and Protocol Versioning_.
- arc42: `04_solution_strategy.adoc`, `05_building_block_view.adoc` (State
  Coordinator, UI Rendering Core).
