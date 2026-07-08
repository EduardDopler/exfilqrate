// Partial text preview (see PRD _Progress Visualization_ (text); VISION.md
// "Progress Visualization"). Pure logic: renders whichever source-index
// byte slices are already solved (US-017's `FountainDecoder.partialData`)
// as best-effort UTF-8 text, with a placeholder run standing in for each
// still-missing byte range — this is explicitly provisional, shown before
// the final SHA-256 verification (US-041/US-042) confirms the reconstructed
// bytes are correct. @see US-035

/** The character repeated to represent a still-missing byte range. */
const PLACEHOLDER_CHAR = "░";

/**
 * Builds a provisional text preview from partially solved fountain-decoder
 * slices. `totalBytes` and `symbolSize` come from the active header's
 * `sz`/`symSz` fields, letting every slice's exact expected byte length be
 * computed even for a still-missing slot (the last slot may be shorter than
 * `symbolSize`). Each solved slice is decoded independently as UTF-8
 * (best-effort; a multi-byte character split across a slice boundary may
 * render imperfectly at that seam — an accepted limitation of a
 * *provisional* preview, not the final, hash-verified text). @see US-035
 */
export function buildPartialTextPreview(
  slices: readonly (Uint8Array | undefined)[],
  totalBytes: number,
  symbolSize: number,
): string {
  const decoder = new TextDecoder("utf-8", { fatal: false });
  let preview = "";

  for (let index = 0; index < slices.length; index++) {
    const sliceLength = Math.max(
      0,
      Math.min(symbolSize, totalBytes - index * symbolSize),
    );
    const slice = slices[index];
    if (slice) {
      preview += decoder.decode(slice.slice(0, sliceLength));
    } else {
      preview += PLACEHOLDER_CHAR.repeat(Math.max(1, sliceLength));
    }
  }

  return preview;
}
