// Sender "get ready" countdown (see PRD "Sender Transmission Behavior").
// Before the real barcode stream begins, the broadcast box shows a short
// 3-2-1 countdown rendered as QR-styled bitmaps: each step is a module grid
// with the three corner finder patterns of a real QR code, but the interior
// modules spell out the numeral rather than encoding any data. These frames
// are deliberately NOT scannable QR codes — they carry no protocol payload,
// so a receiver simply never decodes them and stays in its waiting state
// while the sender (and receiver) get aligned. Rendering the numerals in the
// same box and size as the real frames (see `ui/broadcast-view.ts`) means the
// receiver is already aimed and focused when frame 1 arrives.
//
// This module is pure logic (which modules are dark for a given digit); the
// canvas rasterization lives in `core/codec/qr`'s `renderModuleMatrix`, and
// the timed playback lives in `ui/broadcast-view.ts`. @see US-024

/** The digits shown, in order, before the real stream starts. */
export type CountdownDigit = 1 | 2 | 3;

/** The countdown sequence, played highest-to-lowest before streaming. */
export const COUNTDOWN_SEQUENCE: readonly CountdownDigit[] = [3, 2, 1];

/** Milliseconds each countdown digit is shown before the next one. */
export const COUNTDOWN_STEP_MS = 1000;

/**
 * Side length, in modules, of the square countdown grid. Chosen so the
 * three 7x7 finder patterns sit in their corners with room for a large,
 * clearly legible numeral in the centre without ever overlapping them.
 */
export const COUNTDOWN_GRID_SIZE = 29;

const FINDER_SIZE = 7;

/** 5-wide x 7-tall bitmap glyphs for the countdown numerals. */
const DIGIT_GLYPHS: Record<CountdownDigit, readonly string[]> = {
  1: ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  2: ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  3: ["01110", "10001", "00001", "00110", "00001", "10001", "01110"],
};

/** How many grid modules each glyph pixel expands to (keeps the numeral
 * large enough to read from across a room). */
const GLYPH_SCALE = 3;

/**
 * Returns whether module (`row`, `col`) inside a 7x7 finder block is dark:
 * the outer one-module border plus the central 3x3 square, matching a real
 * QR code's finder pattern.
 */
function isFinderModule(row: number, col: number): boolean {
  const onBorder = row === 0 || row === 6 || col === 0 || col === 6;
  const inCentre = row >= 2 && row <= 4 && col >= 2 && col <= 4;
  return onBorder || inCentre;
}

function stampFinder(grid: boolean[][], top: number, left: number): void {
  for (let row = 0; row < FINDER_SIZE; row++) {
    const gridRow = grid[top + row];
    if (!gridRow) {
      continue;
    }
    for (let col = 0; col < FINDER_SIZE; col++) {
      if (isFinderModule(row, col)) {
        gridRow[left + col] = true;
      }
    }
  }
}

function stampDigit(grid: boolean[][], digit: CountdownDigit): void {
  const glyph = DIGIT_GLYPHS[digit];
  const glyphHeight = glyph.length;
  const glyphWidth = glyph[0]?.length ?? 0;
  const startRow = Math.floor(
    (COUNTDOWN_GRID_SIZE - glyphHeight * GLYPH_SCALE) / 2,
  );
  const startCol = Math.floor(
    (COUNTDOWN_GRID_SIZE - glyphWidth * GLYPH_SCALE) / 2,
  );

  for (let gr = 0; gr < glyphHeight; gr++) {
    const glyphRow = glyph[gr];
    if (!glyphRow) {
      continue;
    }
    for (let gc = 0; gc < glyphWidth; gc++) {
      if (glyphRow[gc] !== "1") {
        continue;
      }
      for (let dr = 0; dr < GLYPH_SCALE; dr++) {
        const gridRow = grid[startRow + gr * GLYPH_SCALE + dr];
        if (!gridRow) {
          continue;
        }
        for (let dc = 0; dc < GLYPH_SCALE; dc++) {
          gridRow[startCol + gc * GLYPH_SCALE + dc] = true;
        }
      }
    }
  }
}

/**
 * Builds the dark/light module matrix for one countdown digit: the three
 * corner finder patterns of a real QR code, plus the numeral spelled out in
 * the centre. Pure and deterministic, so it is unit-tested directly; the
 * rasterization to an image happens in `core/codec/qr`. @see US-024
 */
export function computeCountdownModules(digit: CountdownDigit): boolean[][] {
  const grid: boolean[][] = Array.from({ length: COUNTDOWN_GRID_SIZE }, () =>
    Array.from({ length: COUNTDOWN_GRID_SIZE }, () => false),
  );

  const farCorner = COUNTDOWN_GRID_SIZE - FINDER_SIZE;
  stampFinder(grid, 0, 0);
  stampFinder(grid, 0, farCorner);
  stampFinder(grid, farCorner, 0);

  stampDigit(grid, digit);

  return grid;
}
