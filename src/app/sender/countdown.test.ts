import { describe, expect, it } from "vitest";

import {
  COUNTDOWN_GRID_SIZE,
  COUNTDOWN_SEQUENCE,
  COUNTDOWN_STEP_MS,
  computeCountdownModules,
  type CountdownDigit,
} from "./countdown";

describe("countdown sequence", () => {
  it("counts down 3, 2, 1 in order", () => {
    expect(COUNTDOWN_SEQUENCE).toEqual([3, 2, 1]);
  });

  it("uses a one-second step so the whole pre-roll is three seconds", () => {
    expect(COUNTDOWN_STEP_MS).toBe(1000);
    expect(COUNTDOWN_SEQUENCE.length * COUNTDOWN_STEP_MS).toBe(3000);
  });
});

describe("computeCountdownModules", () => {
  const digits: readonly CountdownDigit[] = [1, 2, 3];

  it("returns a square grid of the expected size for every digit", () => {
    for (const digit of digits) {
      const grid = computeCountdownModules(digit);
      expect(grid).toHaveLength(COUNTDOWN_GRID_SIZE);
      for (const row of grid) {
        expect(row).toHaveLength(COUNTDOWN_GRID_SIZE);
      }
    }
  });

  it("stamps QR-style finder patterns in three corners", () => {
    const grid = computeCountdownModules(3);
    const far = COUNTDOWN_GRID_SIZE - 7;

    // Each finder's outer corner and central module are dark.
    for (const [top, left] of [
      [0, 0],
      [0, far],
      [far, 0],
    ] as const) {
      // Outer border corner.
      expect(grid[top]?.[left]).toBe(true);
      // Inner light ring (border - 1 in on both axes).
      expect(grid[top + 1]?.[left + 1]).toBe(false);
      // Central 3x3 dark square.
      expect(grid[top + 3]?.[left + 3]).toBe(true);
    }
  });

  it("leaves the fourth (bottom-right) corner free of a finder pattern", () => {
    const grid = computeCountdownModules(3);
    const last = COUNTDOWN_GRID_SIZE - 1;
    expect(grid[last]?.[last]).toBe(false);
  });

  it("produces a visibly different interior for each digit", () => {
    const three = flatten(computeCountdownModules(3));
    const two = flatten(computeCountdownModules(2));
    const one = flatten(computeCountdownModules(1));

    expect(three).not.toEqual(two);
    expect(two).not.toEqual(one);
    expect(three).not.toEqual(one);
  });

  it("keeps the finder patterns identical across digits", () => {
    const three = computeCountdownModules(3);
    const one = computeCountdownModules(1);
    const far = COUNTDOWN_GRID_SIZE - 7;

    for (const [top, left] of [
      [0, 0],
      [0, far],
      [far, 0],
    ] as const) {
      for (let row = 0; row < 7; row++) {
        for (let col = 0; col < 7; col++) {
          expect(three[top + row]?.[left + col]).toBe(
            one[top + row]?.[left + col],
          );
        }
      }
    }
  });

  it("draws the numeral without overlapping any finder pattern", () => {
    // The finder columns (0-6 and far-onward) must be untouched by the
    // centred numeral, so the digit never corrupts a corner marker.
    const grid = computeCountdownModules(2);
    const far = COUNTDOWN_GRID_SIZE - 7;
    for (let row = 7; row < far; row++) {
      const gridRow = grid[row];
      expect(gridRow).toBeDefined();
      // Rows strictly between the top and bottom finders carry only the
      // numeral, which lives in the central columns — the finder columns
      // stay clear here.
      for (let col = 0; col < 7; col++) {
        expect(gridRow?.[col]).toBe(false);
      }
    }
  });
});

function flatten(grid: readonly (readonly boolean[])[]): boolean[] {
  return grid.flatMap((row) => [...row]);
}
