// Sender offered byte rate (see PRD "Sender Payload Feedback", "Progress and
// ETA"). Pure logic: the nominal byte rate the broadcast loop offers per
// second, purely derived from the chosen settings — NOT measured goodput,
// and not necessarily the rate the receiver can actually decode (repair
// symbols may be lost to scanning misses, motion blur, or a slower device).
// Complements the receiver's own decoded goodput (`receiver/throughput.ts`,
// also US-064). @see US-064

import { deriveChunkSize, type SenderSettingsParameters } from "./settings";

/**
 * The nominal offered byte rate: how many source-symbol bytes the broadcast
 * loop offers per second at the chosen frame rate and derived chunk size.
 * Every frame (including header repeats) currently carries `chunkSize`
 * bytes of payload capacity, so `frameRate * chunkSize` is the loop's own
 * pacing — this must be labelled as an offered rate, not a confirmed one
 * (US-064's own AC wording). @see US-064
 */
export function offeredByteRate(settings: SenderSettingsParameters): number {
  const chunkSize = deriveChunkSize(settings.densityLevel, settings.eccLevel);
  return settings.frameRate * chunkSize;
}
