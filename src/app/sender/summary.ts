// Live payload summary with a debounced SHA-256 (see PRD "Sender Payload
// Feedback"). Surfaces the payload's key facts as soon as text is entered
// or a file is selected -- before Start is pressed -- reusing the same
// chunk-size derivation the preflight review uses after Start (US-057) and
// the theoretical duration estimate (US-026). The SHA-256 is the one
// expensive part, so it is debounced rather than recomputed on every
// keystroke; everything else is cheap enough to recompute immediately.
// @see US-060

import { hashPayload } from "../core/io";
import type { Payload } from "./payload";
import { estimateTransferSeconds } from "./estimate";
import { deriveChunkSize, type SenderSettingsParameters } from "./settings";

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

export type LiveSummaryState =
  | { readonly status: "empty" }
  | {
      readonly status: "ready";
      readonly summary: PayloadSummary;
      readonly hashStatus: HashStatus;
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
  const chunkSize = deriveChunkSize(settings.densityLevel, settings.eccLevel);
  const estimatedSourceSymbols = Math.max(
    1,
    Math.ceil(payload.byteSize / chunkSize),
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
   * Recomputes the summary for `payload` and (re)starts the debounced
   * SHA-256 timer, cancelling any previous still-pending digest so rapid
   * changes never queue up multiple hashes. Pass `undefined` for an empty
   * input, clearing the summary rather than leaving a stale one showing.
   * @see US-060
   */
  update(payload: Payload | undefined): void;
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
      cancelPending?.();
      cancelPending = undefined;
      generation += 1;
      const currentGeneration = generation;

      if (!payload) {
        state = { status: "empty" };
        notify();
        return;
      }

      const summary = computePayloadSummary(payload, getSettings());
      state = { status: "ready", summary, hashStatus: { state: "computing" } };
      notify();

      cancelPending = scheduler(() => {
        void hashPayload(payload.bytes).then((hash) => {
          if (currentGeneration !== generation) {
            return; // Superseded by a later `update()` — discard.
          }
          state = {
            status: "ready",
            summary,
            hashStatus: { state: "ready", hash },
          };
          notify();
        });
      }, debounceMs);
    },
  };
}
