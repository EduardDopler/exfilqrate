// Live payload summary with a debounced SHA-256 (see PRD "Sender Payload
// Feedback"). Surfaces the payload's key facts as soon as text is entered
// or a file is selected -- before Start is pressed -- reusing the same
// chunk-size derivation used for the theoretical duration estimate
// (US-026). The SHA-256 is the one expensive part, so it is debounced
// rather than recomputed on every keystroke; everything else is cheap
// enough to recompute immediately.
//
// This is also the single box shown once "Start Transfer" is pressed: what
// was originally a separate preflight review (US-021) showed almost the
// same facts a second time, so it was folded in here rather than kept as a
// second box (see US-021's superseding note). `beginTransfer` adds a fresh
// transfer ID and its own independently-computed hash (not reused from the
// live preview above, to avoid ever sending bytes that do not match the
// preview's debounced digest) once transmission actually starts. @see
// US-060, US-021
import { hashPayload } from "../core/io";
import { generateTransferId } from "../core/state";
import type { Payload } from "./payload";
import { estimateTransferSeconds } from "./estimate";
import { sourceSymbolCount, type SenderSettingsParameters } from "./settings";

/** How long to wait, after the payload last changed, before starting the
 * SHA-256 digest -- "settles to the final value shortly after typing
 * stops" (US-060's Gherkin). Not spec-mandated; chosen and documented here,
 * the same "PRD deliberately underspecifies this" situation as US-026's
 * duration-estimate formula. */
export const SUMMARY_HASH_DEBOUNCE_MS = 400;

/** Whether the debounced SHA-256 has settled yet. @see US-060 */
export type HashStatus =
  | { readonly state: "computing" }
  | { readonly state: "ready"; readonly hash: string };

/** The synchronous facts shown about the current payload, with no hashing
 * involved. @see US-060 */
export type PayloadSummary =
  | {
      readonly kind: "text";
      readonly byteSize: number;
      readonly characterCount: number;
      readonly estimatedSourceSymbols: number;
      readonly estimatedDurationSeconds: number;
    }
  | {
      readonly kind: "file";
      readonly byteSize: number;
      readonly fileName: string | null;
      readonly mimeType: string | null;
      readonly estimatedSourceSymbols: number;
      readonly estimatedDurationSeconds: number;
    };

/** A transfer begun for the currently-summarized payload (US-021, US-044):
 * a fresh transfer ID and its own hash, computed independently of the live
 * preview's debounced digest above so the broadcast never starts before
 * its exact bytes have actually been hashed. Cleared by the next `update()`
 * (e.g. editing the payload after Stop, US-063) so a stale transfer is
 * never shown alongside newly-entered content. */
export interface PayloadTransfer {
  readonly id: number;
  readonly hashStatus: HashStatus;
}

export type LiveSummaryState =
  | { readonly status: "empty" }
  | {
      readonly status: "ready";
      readonly payload: Payload;
      readonly summary: PayloadSummary;
      readonly hashStatus: HashStatus;
      readonly transfer?: PayloadTransfer;
    };

export type LiveSummaryListener = (state: LiveSummaryState) => void;

/**
 * Computes the size/type/estimate facts of `payload` under `settings`. Pure
 * and synchronous -- the non-hashing half of the live summary, kept
 * separate so it can be unit-tested without exercising the debounce/async
 * hashing machinery below. @see US-060
 */
export function computePayloadSummary(
  payload: Payload,
  settings: SenderSettingsParameters,
): PayloadSummary {
  const estimatedSourceSymbols = sourceSymbolCount(
    payload.byteSize,
    settings.densityLevel,
    settings.eccLevel,
  );
  const estimatedDurationSeconds = estimateTransferSeconds(
    payload.byteSize,
    settings,
  );

  if (payload.type === "text") {
    return {
      kind: "text",
      byteSize: payload.byteSize,
      characterCount: payload.characterCount,
      estimatedSourceSymbols,
      estimatedDurationSeconds,
    };
  }
  return {
    kind: "file",
    byteSize: payload.byteSize,
    fileName: payload.fileName,
    mimeType: payload.mimeType,
    estimatedSourceSymbols,
    estimatedDurationSeconds,
  };
}

/** Cancels a scheduled debounce timer. */
type CancelSchedule = () => void;

/**
 * Schedules `run` to fire after `delayMs`, returning a canceller. Defaults
 * to a real `setTimeout`; tests inject a controllable fake so the debounce
 * behavior (only the most recently scheduled call ever actually fires) can
 * be verified without waiting on real time -- the same "injectable clock"
 * convention `sender/estimate.ts`'s `createReceiverMayBeDoneTracker` already
 * uses for its own timing logic.
 */
export type Scheduler = (run: () => void, delayMs: number) => CancelSchedule;

const defaultScheduler: Scheduler = (run, delayMs) => {
  const id = setTimeout(run, delayMs);
  return () => clearTimeout(id);
};

export interface LiveSummaryController {
  getState(): LiveSummaryState;
  subscribe(listener: LiveSummaryListener): () => void;
  /**
   * Recomputes the summary for `payload`. Pass `undefined` for an empty
   * input, clearing the summary rather than leaving a stale one showing.
   *
   * When `payload` is the exact same object already summarized (e.g. a
   * settings change such as switching presets, which re-summarizes the
   * unchanged current payload — see `screen.ts`), only the settings-derived
   * fields (estimated source symbols, duration) are recomputed; the SHA-256
   * is a pure function of the payload's bytes, so an already-ready or
   * still-in-flight digest is left untouched rather than restarted. A
   * genuinely different payload (re)starts the debounced SHA-256 timer,
   * cancelling any previous still-pending digest so rapid changes never
   * queue up multiple hashes.
   * @see US-060
   */
  update(payload: Payload | undefined): void;
  /**
   * Draws a fresh transfer ID for the currently-summarized payload
   * (US-044) — guaranteed distinct from `previousTransferId` when given, so
   * a restart after Stop (US-025) is never mistaken for the transfer
   * before it — and starts hashing that payload independently of the live
   * preview's own debounced digest (US-021/US-041). Only valid to call
   * while a payload is present (`status === "ready"`); throws otherwise.
   * @see US-021, US-025, US-044
   */
  beginTransfer(previousTransferId?: number): number;
}

/**
 * Creates a live summary controller. `getSettings` is read fresh on every
 * `update()` (not captured once), so a settings change while a payload is
 * already entered (e.g. switching presets) is reflected without the caller
 * needing to re-wire anything. @see US-060
 */
export function createLiveSummary(
  getSettings: () => SenderSettingsParameters,
  options: { debounceMs?: number; scheduler?: Scheduler } = {},
): LiveSummaryController {
  const debounceMs = options.debounceMs ?? SUMMARY_HASH_DEBOUNCE_MS;
  const scheduler = options.scheduler ?? defaultScheduler;

  let state: LiveSummaryState = { status: "empty" };
  let cancelPending: CancelSchedule | undefined;
  // Guards against a stale, already-scheduled hash resolving after a later
  // `update()` superseded it (e.g. the payload changed again while the
  // previous digest was still computing).
  let generation = 0;
  const listeners = new Set<LiveSummaryListener>();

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
    update(payload) {
      if (!payload) {
        cancelPending?.();
        cancelPending = undefined;
        generation += 1;
        state = { status: "empty" };
        notify();
        return;
      }

      if (state.status === "ready" && state.payload === payload) {
        // Same payload, only settings changed (e.g. a different preset) --
        // the SHA-256 is unaffected, so leave any pending/settled digest
        // alone and just refresh the settings-derived fields. Recomputing
        // the hash here would be wasted work and would flicker an
        // already-settled digest back to "Computing…" for no reason.
        state = {
          ...state,
          summary: computePayloadSummary(payload, getSettings()),
        };
        notify();
        return;
      }

      cancelPending?.();
      cancelPending = undefined;
      generation += 1;
      const currentGeneration = generation;

      const summary = computePayloadSummary(payload, getSettings());
      state = {
        status: "ready",
        payload,
        summary,
        hashStatus: { state: "computing" },
      };
      notify();

      cancelPending = scheduler(() => {
        void hashPayload(payload.bytes).then((hash) => {
          if (currentGeneration !== generation) {
            return; // Superseded by a later `update()` — discard.
          }
          // A transfer may have already begun (US-021) while this preview
          // digest was still in flight — preserve it rather than dropping
          // it, since only a later `update()` (a new payload) should ever
          // clear it.
          const transfer =
            state.status === "ready" ? state.transfer : undefined;
          state = {
            status: "ready",
            payload,
            summary,
            hashStatus: { state: "ready", hash },
            transfer,
          };
          notify();
        });
      }, debounceMs);
    },
    beginTransfer(previousTransferId) {
      if (state.status !== "ready") {
        throw new Error("Cannot begin a transfer without a payload.");
      }
      const { payload } = state;
      const transferId = generateTransferId(previousTransferId);
      state = {
        ...state,
        transfer: { id: transferId, hashStatus: { state: "computing" } },
      };
      notify();

      void hashPayload(payload.bytes).then((hash) => {
        // Guard against a stale digest resolving after a later `update()`/
        // `beginTransfer()` superseded this one.
        if (state.status === "ready" && state.transfer?.id === transferId) {
          state = {
            ...state,
            transfer: { id: transferId, hashStatus: { state: "ready", hash } },
          };
          notify();
        }
      });

      return transferId;
    },
  };
}
