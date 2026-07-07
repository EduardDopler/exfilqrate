// Header frame interleaving (see SI-1 SYS-SI1-002, arc42 04_solution_strategy
// "Interleaved Header Frames"). @see US-014
//
// `headerInterval` counts *data* frames between header repeats, matching ADR
// 5's concrete preset table ("header interval: every 5 data frames" for
// Reliable, etc.): each repeat cycle is `headerInterval` data frames plus the
// header itself, so a header appears at least once in every run of
// `headerInterval + 1` consecutive raw frames.

/** Inserts `header` before the first data frame and again after every
 * `headerInterval` data frames, so a late-joining receiver reads full
 * metadata without waiting for the whole stream (US-014). */
export function interleaveHeaderFrames<Header, DataFrame>(
  header: Header,
  dataFrames: readonly DataFrame[],
  headerInterval: number,
): Array<Header | DataFrame> {
  if (!Number.isInteger(headerInterval) || headerInterval < 1) {
    throw new RangeError("headerInterval must be a positive integer");
  }

  const result: Array<Header | DataFrame> = [header];
  dataFrames.forEach((frame, index) => {
    result.push(frame);
    if ((index + 1) % headerInterval === 0) {
      result.push(header);
    }
  });
  return result;
}
