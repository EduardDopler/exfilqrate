import { describe, expect, it } from "vitest";
import { interleaveHeaderFrames } from "./interleave";

// US-014: Interleave repeated header frames.
type Header = { readonly kind: "header" };
type Data = { readonly kind: "data"; readonly seq: number };

const header: Header = { kind: "header" };

function dataFrames(count: number): Data[] {
  return Array.from({ length: count }, (_, seq) => ({ kind: "data", seq }));
}

function isHeader(frame: Header | Data): frame is Header {
  return frame.kind === "header";
}

describe("interleaveHeaderFrames", () => {
  it("starts the stream with a header frame", () => {
    const result = interleaveHeaderFrames(header, dataFrames(3), 5);

    expect(result[0]).toBe(header);
  });

  it("returns just the header when there are no data frames yet", () => {
    const result = interleaveHeaderFrames(header, [], 5);

    expect(result).toEqual([header]);
  });

  it("preserves data frame order", () => {
    const frames = dataFrames(12);

    const result = interleaveHeaderFrames(header, frames, 5);
    const dataOnly = result.filter((frame): frame is Data => !isHeader(frame));

    expect(dataOnly).toEqual(frames);
  });

  it("repeats a header at least every N+1 frames for any window of the stream", () => {
    // headerInterval counts data frames between headers (ADR 5's "every N
    // data frames" reading of SYS-SI1-002), so a header repeat cycle spans
    // headerInterval data frames plus the header itself: N+1 raw frames.
    const headerInterval = 5;
    const result = interleaveHeaderFrames(
      header,
      dataFrames(37),
      headerInterval,
    );
    const windowSize = headerInterval + 1;

    for (let start = 0; start <= result.length - windowSize; start++) {
      const window = result.slice(start, start + windowSize);
      expect(window.some(isHeader)).toBe(true);
    }
  });

  it("inserts a header before every single data frame when the interval is 1", () => {
    const result = interleaveHeaderFrames(header, dataFrames(3), 1);

    expect(result.filter(isHeader)).toHaveLength(4); // leading + one per frame
  });

  it("emits only a leading header when there are fewer data frames than the interval", () => {
    const result = interleaveHeaderFrames(header, dataFrames(2), 5);

    expect(result.filter(isHeader)).toHaveLength(1);
    expect(result).toHaveLength(3);
  });

  it("lets a late joiner read a repeated header mid-stream", () => {
    const frames = dataFrames(23);

    const result = interleaveHeaderFrames(header, frames, 5);
    const midStreamWindow = result.slice(10, 15);

    expect(midStreamWindow.some(isHeader)).toBe(true);
  });

  it.each([0, -1, 1.5])(
    "rejects a non-positive-integer header interval (%s)",
    (headerInterval) => {
      expect(() =>
        interleaveHeaderFrames(header, dataFrames(3), headerInterval),
      ).toThrow();
    },
  );
});
